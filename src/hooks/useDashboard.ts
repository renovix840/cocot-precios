// src/hooks/useDashboard.ts
import { useState, useEffect } from 'react';
import { listasService } from '../lib/preciosService';
import { supabase } from '../lib/supabase';
import type { ListaPrecio } from '../types';

export interface DashboardStats {
  totalListasVigentes: number;
  totalArticulosVigentes: number;
  totalEspecialesActivos: number;
  ultimaImportacion: string | null;
  listasVigentes: ListaPrecio[];
  hayDuplicados: boolean;
  duplicados: ListaPrecio[][];
}

/** Agrupa listas por proveedor+tipo+mes+año y devuelve grupos con más de 1 lista vigente */
function detectarDuplicados(listas: ListaPrecio[]): ListaPrecio[][] {
  const grupos = new Map<string, ListaPrecio[]>();
  for (const l of listas) {
    const key = `${l.proveedor}|${l.tipo}|${l.anio_vigencia}|${l.mes_vigencia}`;
    if (!grupos.has(key)) grupos.set(key, []);
    grupos.get(key)!.push(l);
  }
  return Array.from(grupos.values()).filter(g => g.length > 1);
}

export function useDashboard() {
  const [stats,    setStats]    = useState<DashboardStats | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      try {
        setCargando(true);
        setError(null);

        // Listas vigentes — usar es_vigente para evitar duplicados en el listado principal
        const todasVigentes = await listasService.getVigentes(); // estado='vigente'

        // Conteos reales vía COUNT en BD (sin traer todos los registros)
        const [{ count: countArticulos }, { count: countEspeciales }] = await Promise.all([
          supabase.from('articulos_precio')
            .select('id', { count: 'exact', head: true })
            .not('lista_id', 'is', null),
          supabase.from('articulos_precio')
            .select('id', { count: 'exact', head: true })
            .in('lista_id',
              todasVigentes
                .filter(l => l.tipo !== 'normal')
                .map(l => l.id)
            ),
        ]);

        if (cancelado) return;

        const duplicados = detectarDuplicados(todasVigentes);
        const ultimaFecha = todasVigentes.length > 0 ? todasVigentes[0].fecha_carga : null;

        setStats({
          totalListasVigentes:    todasVigentes.length,
          totalArticulosVigentes: countArticulos ?? 0,
          totalEspecialesActivos: countEspeciales ?? 0,
          ultimaImportacion:      ultimaFecha,
          listasVigentes:         todasVigentes,
          hayDuplicados:          duplicados.length > 0,
          duplicados,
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
