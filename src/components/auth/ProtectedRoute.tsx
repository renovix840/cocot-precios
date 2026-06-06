// src/components/auth/ProtectedRoute.tsx
// Guard de rutas — verifica sesión y rol antes de renderizar.
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import type { UserRol } from '../../types';

interface Props {
  children: React.ReactNode;
  soloRol?: UserRol; // undefined = cualquier autenticado
}

export function ProtectedRoute({ children, soloRol }: Props) {
  const { user, perfil, cargando, sessionChecked } = useAuth();
  const location = useLocation();

  // Esperar verificación inicial
  if (!sessionChecked || cargando) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'system-ui', color: '#555' }}>
        Cargando...
      </div>
    );
  }

  // Sin sesión → login, guardando ruta de origen para volver
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // Sin perfil activo
  if (!perfil || !perfil.activo) {
    return <Navigate to="/login" replace />;
  }

  // Rol incorrecto → redirigir a /consulta (zona segura para cualquier usuario)
  if (soloRol && perfil.rol !== soloRol) {
    return <Navigate to="/consulta" replace />;
  }

  return <>{children}</>;
}

// Atajo para rutas exclusivas de admin
export function AdminRoute({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute soloRol="admin">{children}</ProtectedRoute>;
}
