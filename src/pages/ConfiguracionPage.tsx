// src/pages/ConfiguracionPage.tsx
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ConfiguracionComercialPanel } from '../components/ConfiguracionComercial';
export function ConfiguracionPage() {
  const { esAdmin, cargando } = useAuth();
  if (cargando) return null;
  if (!esAdmin) return <Navigate to="/dashboard" replace />;
  return <ConfiguracionComercialPanel />;
}
