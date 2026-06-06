// src/pages/UsuariosPage.tsx — Gestión de usuarios (solo admin)
import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { UsuarioPerfil, UserRol } from '../types';

export function UsuariosPage() {
  const [usuarios, setUsuarios]   = useState<UsuarioPerfil[]>([]);
  const [cargando, setCargando]   = useState(true);
  const [error,    setError]      = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true); setError(null);
    const { data, error: err } = await supabase
      .from('usuarios_perfil')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError('No se pudieron cargar los usuarios.');
    else setUsuarios(data as UsuarioPerfil[]);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiarRol = async (u: UsuarioPerfil, nuevoRol: UserRol) => {
    setGuardando(u.id);
    const { error: err } = await supabase
      .from('usuarios_perfil').update({ rol: nuevoRol }).eq('id', u.id);
    if (err) setError('Error al cambiar el rol.');
    else setUsuarios(prev => prev.map(x => x.id === u.id ? { ...x, rol: nuevoRol } : x));
    setGuardando(null);
  };

  const toggleActivo = async (u: UsuarioPerfil) => {
    setGuardando(u.id);
    const { error: err } = await supabase
      .from('usuarios_perfil').update({ activo: !u.activo }).eq('id', u.id);
    if (err) setError('Error al cambiar el estado.');
    else setUsuarios(prev => prev.map(x => x.id === u.id ? { ...x, activo: !x.activo } : x));
    setGuardando(null);
  };

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <h2 style={s.titulo}>Usuarios</h2>
        <p style={s.subtit}>
          Para crear usuarios nuevos: Supabase → Authentication → Users → Invite user.
          Después asignar el rol aquí.
        </p>
      </div>

      {error && <div style={s.errorBox}>{error}</div>}

      {cargando ? (
        <div style={s.loading}>Cargando usuarios...</div>
      ) : (
        <div style={s.lista}>
          {usuarios.length === 0 && (
            <div style={s.vacio}>No hay usuarios registrados.</div>
          )}
          {usuarios.map(u => (
            <div key={u.id} style={{ ...s.fila, opacity: u.activo ? 1 : 0.55 }}>
              <div style={s.info}>
                <div style={s.nombre}>{u.nombre || '(sin nombre)'}</div>
                <div style={s.email}>{u.email}</div>
              </div>
              <select
                value={u.rol}
                disabled={guardando === u.id}
                onChange={e => cambiarRol(u, e.target.value as UserRol)}
                style={s.select}
              >
                <option value="admin">Administrador</option>
                <option value="consulta">Consulta</option>
              </select>
              <button
                disabled={guardando === u.id}
                onClick={() => toggleActivo(u)}
                style={{ ...s.badge, ...(u.activo ? s.badgeActivo : s.badgeInactivo) }}
              >
                {guardando === u.id ? '...' : u.activo ? 'Activo' : 'Inactivo'}
              </button>
            </div>
          ))}
        </div>
      )}

      <div style={s.ayuda}>
        <strong style={{ display: 'block', marginBottom: '8px' }}>
          ¿Cómo crear un usuario nuevo?
        </strong>
        <ol style={{ margin: 0, paddingLeft: '18px', lineHeight: 1.8 }}>
          <li>Supabase → Authentication → Users → "Invite user"</li>
          <li>El usuario recibe email para establecer contraseña</li>
          <li>Volver aquí y asignarle el rol correspondiente</li>
          <li>Por defecto todos los usuarios nuevos tienen rol "consulta"</li>
        </ol>
      </div>
    </div>
  );
}

const s = {
  wrap:          { padding: '24px', maxWidth: '700px', fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  header:        { marginBottom: '20px' } as React.CSSProperties,
  titulo:        { margin: '0 0 6px', fontSize: '20px', color: '#1a1a2e' } as React.CSSProperties,
  subtit:        { margin: 0, fontSize: '13px', color: '#666' } as React.CSSProperties,
  errorBox:      { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '8px', padding: '12px 16px', color: '#c0392b', fontSize: '13px', marginBottom: '16px' } as React.CSSProperties,
  loading:       { color: '#888', fontSize: '14px' } as React.CSSProperties,
  vacio:         { color: '#888', fontSize: '14px' } as React.CSSProperties,
  lista:         { display: 'flex', flexDirection: 'column' as const, gap: '8px' } as React.CSSProperties,
  fila:          { background: '#fff', border: '1px solid #e8eaf0', borderRadius: '10px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' } as React.CSSProperties,
  info:          { flex: 1, minWidth: 0 } as React.CSSProperties,
  nombre:        { fontWeight: 600, fontSize: '14px', color: '#1a1a2e', whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' } as React.CSSProperties,
  email:         { fontSize: '12px', color: '#888', marginTop: '2px', whiteSpace: 'nowrap' as const, overflow: 'hidden', textOverflow: 'ellipsis' } as React.CSSProperties,
  select:        { padding: '5px 8px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '12px', color: '#333', background: '#fff', cursor: 'pointer' } as React.CSSProperties,
  badge:         { padding: '4px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' as const } as React.CSSProperties,
  badgeActivo:   { background: '#e6f4ea', color: '#1e7e34' } as React.CSSProperties,
  badgeInactivo: { background: '#f0f0f0', color: '#888' } as React.CSSProperties,
  ayuda:         { marginTop: '32px', background: '#f8f9fa', border: '1px solid #e8eaf0', borderRadius: '10px', padding: '16px 20px', fontSize: '13px', color: '#555' } as React.CSSProperties,
};
