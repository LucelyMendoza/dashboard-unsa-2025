import { AuthError, createServerSession, requireSession, SESSION_COOKIE, verifyFirebaseIdToken } from '@/lib/auth-verify';
import { getUserByEmail } from '@/lib/roles-server';

function json(data: unknown, init?: ResponseInit) {
  return Response.json(data, {
    ...init,
    headers: { 'Cache-Control': 'private, no-store', ...init?.headers },
  });
}

export async function GET(request: Request) {
  try {
    return json({ user: await requireSession(request) });
  } catch (error) {
    const authError = error as AuthError;
    return json({ error: authError.message }, { status: authError.status ?? 401 });
  }
}

export async function POST(request: Request) {
  const authorization = request.headers.get('authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return json({ error: 'Falta el token de Firebase.' }, { status: 401 });

  try {
    const { email } = await verifyFirebaseIdToken(token);
    const user = getUserByEmail(email);
    if (!user) return json({ error: 'Este correo no tiene un rol asignado.' }, { status: 403 });

    const session = await createServerSession(email);
    const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
    return json({ user }, {
      headers: {
        'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(session.token)}; Path=/; Max-Age=${session.maxAge}; HttpOnly; SameSite=Strict${secure}`,
      },
    });
  } catch (error) {
    const authError = error as AuthError;
    return json({ error: authError.message }, { status: authError.status ?? 401 });
  }
}

export async function DELETE(request: Request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return json({ success: true }, {
    headers: { 'Set-Cookie': `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure}` },
  });
}
