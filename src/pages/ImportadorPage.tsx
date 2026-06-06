// src/pages/ImportadorPage.tsx
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { ImportadorExcel } from '../components/ImportadorExcel';

export function ImportadorPage() {
  const { esAdmin, cargando } = useAuth();
  if (cargando)  return null;
  if (!esAdmin)  return <Navigate to="/dashboard" replace />;
  return <ImportadorExcel />;
}
