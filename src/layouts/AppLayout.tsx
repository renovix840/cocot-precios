// src/layouts/AppLayout.tsx
import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { UserRol } from '../types';

interface NavItem { to: string; label: string; icon: string; roles: UserRol[]; }

const NAV_ITEMS: NavItem[] = [
  // Accesible para ambos roles
  { to: '/consulta',      label: 'Consulta Rápida',  icon: '🔍', roles: ['admin', 'consulta'] },
  // Solo admin
  { to: '/dashboard',     label: 'Dashboard',        icon: '🏠', roles: ['admin'] },
  { to: '/importar',      label: 'Importar Lista',   icon: '📥', roles: ['admin'] },
  { to: '/correccion',   label: 'Corrección Precios', icon: '✏️', roles: ['admin'] },
  { to: '/historial',     label: 'Historial',        icon: '🗂', roles: ['admin'] },
  { to: '/comparativo',   label: 'Comparativo',      icon: '📊', roles: ['admin'] },
  { to: '/mayorista',     label: 'Vta. Mayorista',   icon: '📋', roles: ['admin'] },
  { to: '/pendientes',    label: 'Pendientes',       icon: '⚠️', roles: ['admin'] },
  { to: '/estadisticas',  label: 'Estadísticas',     icon: '📈', roles: ['admin'] },
  { to: '/configuracion', label: 'Configuración',    icon: '⚙️', roles: ['admin'] },
  { to: '/usuarios',      label: 'Usuarios',         icon: '👥', roles: ['admin'] },
];

export function AppLayout() {
  const { user, perfil, cargando, sessionChecked, signOut, rol } = useAuth();
  const navigate = useNavigate();
  const [sesionExpirada, setSesionExpirada] = useState(false);

  // Detectar sesión expirada
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setSesionExpirada(true);
      if (event === 'TOKEN_REFRESHED') setSesionExpirada(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Esperar verificación inicial — evita flash de redirect
  if (!sessionChecked || cargando) {
    return <div style={s.loading}>Cargando...</div>;
  }

  // Sin sesión → login
  if (!user) return <Navigate to="/login" replace />;

  // Con sesión pero sin perfil activo → login
  if (!perfil || !perfil.activo) return <Navigate to="/login" replace />;

  const itemsVisibles = NAV_ITEMS.filter(item => rol ? item.roles.includes(rol) : false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div style={s.root}>

      {/* Modal sesión expirada */}
      {sesionExpirada && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>⏱</div>
            <div style={{ fontWeight: 700, color: '#1a1a2e', marginBottom: '8px' }}>Sesión expirada</div>
            <div style={{ fontSize: '13px', color: '#666', marginBottom: '20px' }}>
              Tu sesión expiró. Ingresá nuevamente.
            </div>
            <button
              style={s.btnModal}
              onClick={() => navigate('/login', { replace: true })}
            >
              Ir al login
            </button>
          </div>
        </div>
      )}

      <aside style={s.sidebar}>
        <div style={s.logo}>
          <div style={s.logoIcon}>C</div>
          <div>
            <div style={s.logoTit}>Cocot</div>
            <div style={s.logoSub}>Precios</div>
          </div>
        </div>

        <nav style={s.nav}>
          {itemsVisibles.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              style={({ isActive }) => ({ ...s.link, ...(isActive ? s.linkActive : {}) })}
            >
              <span style={s.icon}>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div style={s.bottom}>
          <div style={s.perfilBox}>
            <div style={s.perfilNombre}>{perfil.nombre || perfil.email}</div>
            <div style={s.perfilRol}>
              {perfil.rol === 'admin' ? 'Administrador' : 'Consulta'}
            </div>
          </div>
          <button style={s.btnSalir} onClick={handleSignOut}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main style={s.main}>
        <Outlet />
      </main>
    </div>
  );
}

const s = {
  root:        { display: 'flex', minHeight: '100vh', fontFamily: 'system-ui, sans-serif', background: '#f4f6f9' } as React.CSSProperties,
  loading:     { display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#555', fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  sidebar:     { width: '220px', minWidth: '220px', background: '#1a1a2e', display: 'flex', flexDirection: 'column' as const, position: 'sticky' as const, top: 0, height: '100vh', overflow: 'hidden' },
  logo:        { display: 'flex', alignItems: 'center', gap: '10px', padding: '20px 16px 16px', borderBottom: '1px solid rgba(255,255,255,.1)' } as React.CSSProperties,
  logoIcon:    { width: '36px', height: '36px', background: '#1E6FD9', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: '18px', flexShrink: 0 } as React.CSSProperties,
  logoTit:     { color: '#fff', fontWeight: 700, fontSize: '15px', lineHeight: 1.2 } as React.CSSProperties,
  logoSub:     { color: '#8888aa', fontSize: '11px' } as React.CSSProperties,
  nav:         { flex: 1, padding: '12px 8px', display: 'flex', flexDirection: 'column' as const, gap: '2px', overflowY: 'auto' as const },
  link:        { display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', color: '#aaa', textDecoration: 'none', borderRadius: '7px', fontSize: '13px', fontWeight: 500 } as React.CSSProperties,
  linkActive:  { background: '#1E6FD9', color: '#fff' } as React.CSSProperties,
  icon:        { fontSize: '15px', width: '18px', textAlign: 'center' as const, flexShrink: 0 },
  bottom:      { padding: '12px 16px 20px', borderTop: '1px solid rgba(255,255,255,.1)' } as React.CSSProperties,
  perfilBox:   { marginBottom: '10px' } as React.CSSProperties,
  perfilNombre:{ color: '#fff', fontSize: '13px', fontWeight: 600, wordBreak: 'break-word' as const } as React.CSSProperties,
  perfilRol:   { color: '#8888aa', fontSize: '11px', marginTop: '2px' } as React.CSSProperties,
  btnSalir:    { width: '100%', padding: '7px', background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.15)', borderRadius: '6px', color: '#ccc', cursor: 'pointer', fontSize: '12px' } as React.CSSProperties,
  main:        { flex: 1, overflow: 'auto' as const } as React.CSSProperties,
  overlay:     { position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 } as React.CSSProperties,
  modal:       { background: '#fff', borderRadius: '12px', padding: '32px 28px', maxWidth: '320px', width: '90%', textAlign: 'center' as const, boxShadow: '0 8px 40px rgba(0,0,0,.3)' } as React.CSSProperties,
  btnModal:    { padding: '10px 24px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '14px', fontWeight: 600, cursor: 'pointer' } as React.CSSProperties,
};
