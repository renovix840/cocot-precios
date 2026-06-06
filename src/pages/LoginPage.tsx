// src/pages/LoginPage.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { signIn, user, perfil, cargando, sessionChecked } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión activa, redirigir al destino correcto
  useEffect(() => {
    if (!sessionChecked || cargando) return;
    if (user && perfil) {
      const from = (location.state as { from?: string })?.from;
      // admin → dashboard (o ruta previa), consulta → /consulta siempre
      const destino = from && perfil.rol === 'admin'
        ? from
        : perfil.rol === 'admin' ? '/dashboard' : '/consulta';
      navigate(destino, { replace: true });
    }
  }, [user, perfil, cargando, sessionChecked, navigate, location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setError(null);
    setEnviando(true);

    const { error: loginError } = await signIn(email, password);

    if (loginError) {
      setError(loginError);
      setEnviando(false);
    }
    // Si no hay error, el useEffect de arriba redirige cuando user/perfil cambian
  };

  // Pantalla de espera durante verificación inicial
  if (!sessionChecked || cargando) {
    return <div style={s.centro}>Verificando sesión...</div>;
  }

  return (
    <div style={s.fondo}>
      <div style={s.card}>
        <div style={s.logoWrap}>
          <div style={s.logoCircle}>C</div>
          <div>
            <div style={s.logoTit}>Cocot Precios</div>
            <div style={s.logoSub}>Sistema de gestión de listas</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={s.form} noValidate>
          <div style={s.campo}>
            <label style={s.label}>Email</label>
            <input
              style={s.input}
              type="email"
              required
              autoFocus
              autoComplete="email"
              value={email}
              disabled={enviando}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              placeholder="usuario@ejemplo.com"
            />
          </div>

          <div style={s.campo}>
            <label style={s.label}>Contraseña</label>
            <input
              style={s.input}
              type="password"
              required
              autoComplete="current-password"
              value={password}
              disabled={enviando}
              onChange={(e) => { setPassword(e.target.value); setError(null); }}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div style={s.error}>{error}</div>
          )}

          <button
            type="submit"
            style={enviando || !email || !password ? s.btnDis : s.btn}
            disabled={enviando || !email || !password}
          >
            {enviando ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <div style={s.footer}>Sistema interno — acceso restringido</div>
      </div>
    </div>
  );
}

const s = {
  fondo:      { minHeight: '100vh', background: '#f4f6f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  centro:     { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#555', fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  card:       { background: '#fff', borderRadius: '12px', padding: '40px 36px', width: '100%', maxWidth: '380px', boxShadow: '0 4px 24px rgba(0,0,0,.08)' } as React.CSSProperties,
  logoWrap:   { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' } as React.CSSProperties,
  logoCircle: { width: '44px', height: '44px', background: '#1E6FD9', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: '22px', flexShrink: 0 } as React.CSSProperties,
  logoTit:    { fontSize: '17px', fontWeight: 700, color: '#1a1a2e' } as React.CSSProperties,
  logoSub:    { fontSize: '11px', color: '#888', marginTop: '2px' } as React.CSSProperties,
  form:       { display: 'flex', flexDirection: 'column' as const, gap: '16px' },
  campo:      { display: 'flex', flexDirection: 'column' as const, gap: '4px' },
  label:      { fontSize: '12px', fontWeight: 600, color: '#555' } as React.CSSProperties,
  input:      { padding: '9px 12px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '14px', outline: 'none', transition: 'border-color .15s' } as React.CSSProperties,
  error:      { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 12px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  btn:        { padding: '11px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', marginTop: '4px' } as React.CSSProperties,
  btnDis:     { padding: '11px', background: '#aaa', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '14px', cursor: 'not-allowed', marginTop: '4px' } as React.CSSProperties,
  footer:     { textAlign: 'center' as const, marginTop: '24px', fontSize: '11px', color: '#bbb' },
};
