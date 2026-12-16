import 'server-only';

import { jwtVerify, createRemoteJWKSet } from 'jose';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getUserByEmail } from '@/lib/roles-server';
import { FIREBASE_CONFIG } from '@/lib/firebase-config';
import type { UserSession } from '@/types/dashboard';

/**
 * Verifica el token de Firebase y resuelve permisos en el servidor.
 * La asignaci?n de roles nunca se toma de datos enviados por el navegador.
 */
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function verifyFirebaseIdToken(token: string): Promise<{ email: string }> {
  let payload;
  try {
    const result = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_CONFIG.projectId}`,
      audience: FIREBASE_CONFIG.projectId,
    });
    payload = result.payload;
  } catch {
    throw new AuthError('Token inválido o expirado.', 401);
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase().trim() : '';
  if (!email || payload.email_verified !== true) {
    throw new AuthError('El token no tiene un correo verificado.', 403);
  }
  return { email };
}

const SESSION_COOKIE = 'unsa_session';
const SESSION_TTL_SECONDS = 15 * 60;
const encoder = new TextEncoder();

type SessionPayload = { email: string; exp: number; version: 1 };
type AuthEnv = CloudflareEnv & { SESSION_SECRET?: string };

function toBase64Url(value: Uint8Array) {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function getSessionSecret() {
  const { env } = getCloudflareContext();
  const secret = (env as AuthEnv).SESSION_SECRET;
  if (!secret || encoder.encode(secret).byteLength < 32) {
    throw new AuthError('La sesión segura no está configurada en el servidor.', 503);
  }
  return secret;
}

async function getSigningKey(usage: 'sign' | 'verify') {
  return crypto.subtle.importKey(
    'raw', encoder.encode(getSessionSecret()), { name: 'HMAC', hash: 'SHA-256' }, false, [usage],
  );
}

export async function createServerSession(email: string) {
  const payload: SessionPayload = {
    email,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    version: 1,
  };
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await getSigningKey('sign');
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(encodedPayload)));
  return { token: `${encodedPayload}.${toBase64Url(signature)}`, maxAge: SESSION_TTL_SECONDS };
}

async function verifyServerSession(token: string) {
  if (token.length > 4096) throw new AuthError('Sesión inválida.', 401);
  const [encodedPayload, encodedSignature, extra] = token.split('.');
  if (!encodedPayload || !encodedSignature || extra !== undefined) throw new AuthError('Sesión inválida.', 401);
  let signature: Uint8Array<ArrayBuffer>;
  let payload: SessionPayload;
  try {
    signature = fromBase64Url(encodedSignature);
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(encodedPayload))) as SessionPayload;
  } catch {
    throw new AuthError('Sesión inválida.', 401);
  }
  const key = await getSigningKey('verify');
  const valid = await crypto.subtle.verify('HMAC', key, signature, encoder.encode(encodedPayload));
  if (!valid || payload.version !== 1 || typeof payload.email !== 'string' ||
      !Number.isInteger(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new AuthError('Sesión inválida o vencida.', 401);
  }
  return payload.email.toLowerCase().trim();
}

async function resolveUser(email: string): Promise<UserSession> {
  const user = getUserByEmail(email);
  if (!user) throw new AuthError('Este correo no tiene un rol asignado.', 403);
  return user;
}

export async function requireSession(request: Request): Promise<UserSession> {
  const cookie = request.headers.get('cookie') || '';
  const value = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  if (!value) throw new AuthError('Inicia sesión para continuar.', 401);
  let token: string;
  try { token = decodeURIComponent(value.slice(SESSION_COOKIE.length + 1)); } catch { throw new AuthError('Sesión inválida.', 401); }
  return resolveUser(await verifyServerSession(token));
}

export async function requireUser(request: Request): Promise<UserSession> {
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) throw new AuthError('Token de sesión inválido.', 401);
    const { email } = await verifyFirebaseIdToken(token);
    return resolveUser(email);
  }
  return requireSession(request);
}

export async function requireAdmin(request: Request): Promise<{ email: string }> {
  const user = await requireUser(request);
  if (user.role !== 'ADMIN') throw new AuthError('Este correo no tiene rol ADMIN.', 403);
  return { email: user.email };
}

export { SESSION_COOKIE };
