// src/main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';

import { AuthProvider }    from './contexts/AuthContext';
import { AppLayout }       from './layouts/AppLayout';
import { ProtectedRoute, AdminRoute } from './components/auth/ProtectedRoute';

import { LoginPage }          from './pages/LoginPage';
import { DashboardPage }      from './pages/DashboardPage';
import { ImportadorPage }     from './pages/ImportadorPage';
import { HistorialPage }      from './pages/HistorialPage';
import { ComparativoPage }    from './pages/ComparativoPage';
import { BusquedaPage }       from './pages/BusquedaPage';
import { ConsultaRapidaPage } from './pages/ConsultaRapidaPage';
import { VtaMayoristaPage }   from './pages/VtaMayoristaPage';
import { ConfiguracionPage }  from './pages/ConfiguracionPage';
import { EstadisticasPage }   from './pages/EstadisticasPage';
import { PendientesPage }     from './pages/PendientesPage';
import { UsuariosPage }       from './pages/UsuariosPage';
import { CorreccionPreciosPage } from './pages/CorreccionPreciosPage';

const router = createBrowserRouter([
  // Pública
  { path: '/login', element: <LoginPage /> },

  // Protegidas — AppLayout ya verifica sesión
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      // Root → /consulta (zona segura para cualquier rol)
      { index: true, element: <Navigate to="/consulta" replace /> },

      // AMBOS ROLES
      {
        path: 'consulta',
        element: (
          <ProtectedRoute>
            <ConsultaRapidaPage />
          </ProtectedRoute>
        ),
      },
      // BusquedaPage también es accesible para todos (es la consulta avanzada)
      {
        path: 'busqueda',
        element: (
          <ProtectedRoute>
            <BusquedaPage />
          </ProtectedRoute>
        ),
      },

      // SOLO ADMIN ─────────────────────────────────────────────────
      { path: 'dashboard',     element: <AdminRoute><DashboardPage /></AdminRoute> },
      { path: 'importar',      element: <AdminRoute><ImportadorPage /></AdminRoute> },
      { path: 'correccion',    element: <AdminRoute><CorreccionPreciosPage /></AdminRoute> },
      { path: 'historial',     element: <AdminRoute><HistorialPage /></AdminRoute> },
      { path: 'comparativo',   element: <AdminRoute><ComparativoPage /></AdminRoute> },
      { path: 'mayorista',     element: <AdminRoute><VtaMayoristaPage /></AdminRoute> },
      { path: 'pendientes',    element: <AdminRoute><PendientesPage /></AdminRoute> },
      { path: 'estadisticas',  element: <AdminRoute><EstadisticasPage /></AdminRoute> },
      { path: 'configuracion', element: <AdminRoute><ConfiguracionPage /></AdminRoute> },
      { path: 'usuarios',      element: <AdminRoute><UsuariosPage /></AdminRoute> },

      // Catch-all
      { path: '*', element: <Navigate to="/consulta" replace /> },
    ],
  },

  // Cualquier ruta desconocida
  { path: '*', element: <Navigate to="/login" replace /> },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>
);
