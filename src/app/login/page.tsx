'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, LogIn } from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { firebaseAuth } from '@/lib/firebase';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const validatingUser = useRef(false);

  const provider = new GoogleAuthProvider();
  // Fuerza la selección de cuenta para no reutilizar una sesión de Google equivocada.
  provider.setCustomParameters({ prompt: 'select_account' });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!user?.email || validatingUser.current) return;
      validatingUser.current = true;
      setLoading(true);
      try {
        const token = await user.getIdToken();
        const response = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token },
          cache: 'no-store',
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({})) as { error?: string };
          setError(body.error ?? 'Tu correo no tiene acceso a este panel.');
          await signOut(firebaseAuth);
          return;
        }
        // The session cookie is set by the response. Start a fresh document
        // navigation so the dashboard reads that cookie on its first request.
        window.location.replace('/dashboard');
      } catch {
        setError('No se pudo validar tu acceso. Intenta nuevamente.');
        await signOut(firebaseAuth);
      } finally {
        validatingUser.current = false;
        if (firebaseAuth.currentUser) setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);

    try {
      await signInWithPopup(firebaseAuth, provider);
    } catch (err) {
      const message =
        err instanceof Error && err.message ? err.message : 'No se pudo iniciar sesión con Google.';
      // auth/popup-closed-by-user, auth/cancelled-popup-request, auth/popup-blocked, etc.
      if (message.includes('auth/popup-closed-by-user') || message.includes('auth/cancelled-popup-request')) {
        setError('Se canceló el inicio de sesión con Google.');
      } else if (message.includes('auth/popup-blocked')) {
        setError('El navegador bloqueó la ventana de Google. Habilita las ventanas emergentes.');
      } else {
        setError('No se pudo iniciar sesión con Google. Intenta nuevamente.');
      }
      setLoading(false);
    }
  };

  return (
    <div className="login-scene min-h-screen bg-[var(--paper)]">
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-[27rem]">
          <div className="text-center mb-6 sm:mb-8">
            <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-4 border" style={{ backgroundColor: 'var(--granate)', borderColor: 'var(--dorado)' }}>
              <GraduationCap className="text-white" size={24} />
            </div>
            <h2 className="font-serif text-2xl font-normal text-[var(--texto)]">Acceso institucional</h2>
            <p className="text-xs text-[var(--texto-sec)] mt-1 tracking-[0.08em] uppercase">UNSA · Dirección de Servicios Académicos</p>
          </div>

          <div className="bg-[var(--papel)] border rounded-xl shadow-[0_12px_32px_rgba(41,39,34,0.07)] p-5 sm:p-7 space-y-4" style={{ borderColor: 'var(--linea)' }}>
            <div className="h-px rounded-full" style={{ backgroundColor: 'var(--dorado)' }} />
            <p className="text-sm sm:text-[15px] text-[var(--texto-sec)] text-center max-w-sm mx-auto leading-relaxed">
              Ingresa con tu cuenta institucional <span className="font-semibold" style={{ color: 'var(--granate)' }}>@unsa.edu.pe</span> de Google.
            </p>

            {error && (
              <div role="alert" className="rounded-lg px-3 py-2" style={{ border: '1px solid var(--rojo-bg)', backgroundColor: 'var(--rojo-bg)' }}>
                <p className="text-xs text-center" style={{ color: 'var(--rojo)' }}>{error}</p>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 text-white text-sm font-semibold py-3 rounded-lg border shadow-sm transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dorado-oscuro)] disabled:opacity-60"
              style={{ backgroundColor: 'var(--granate)', borderColor: 'var(--granate-oscuro)' }}
            >
              <GoogleIcon />
              {loading ? 'Conectando...' : 'Continuar con Google'}
            </button>

            <div className="flex items-center gap-1.5 justify-center text-[var(--texto)]" aria-live="polite">
              <LogIn size={14} className="opacity-50" />
              <span className="text-[11px] text-[var(--texto-muted)]">Acceso restringido a usuarios autorizados</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}
