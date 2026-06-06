// src/hooks/useDashboard.ts
import { useState, useEffect } from 'react';
import { listasService, busquedaService } from '../lib/preciosService';
import type { ListaPrecio } from '../types';

export interface DashboardStats {
  totalListasVigentes: number;
  totalArticulosVigentes: number;
  totalEspecialesActivos: number;
  ultimaImportacion: string | null;
  listasVigentes: ListaPrecio[];
}

export function useDashboard() {
  const [stats, setStats]     = useState<DashboardStats | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      try {
        setCargando(true);
        setError(null);

        const [listas] = await Promise.all([
          listasService.getVigentes(),
          busquedaService.buscar({ limit: 1 }),
          busquedaService.buscar({ tipos: ['especial', 'oportunidad'], limit: 1 }),
        ]);

        // Para counts reales hacemos búsquedas sin límite pequeño
        const [todosVigentes, todosEspeciales] = await Promise.all([
          busquedaService.buscar({ limit: 9999 }),
          busquedaService.buscar({ tipos: ['especial', 'oportunidad'], limit: 9999 }),
        ]);

        if (cancelado) return;

        const ultimaFecha = listas.length > 0 ? listas[0].fecha_carga : null;

        setStats({
          totalListasVigentes:    listas.length,
          totalArticulosVigentes: todosVigentes.length,
          totalEspecialesActivos: todosEspeciales.length,
          ultimaImportacion:      ultimaFecha,
          listasVigentes:         listas,
        });
      } catch (e) {
        if (!cancelado) setError(e instanceof Error ? e.message : 'Error al cargar');
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    cargar();
    return () => { cancelado = true; };
  }, []);

  return { stats, cargando, error };
}
