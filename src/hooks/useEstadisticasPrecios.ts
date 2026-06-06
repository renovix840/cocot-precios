// src/hooks/useEstadisticasPrecios.ts
// Evolución de precio de un artículo a través del tiempo.
// Consulta todas las listas (vigentes e históricas) y extrae el precio por mes.

import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { formatearPrecio } from '../lib/calculadoraMayorista';

export interface PuntoEvolucion {
  lista_id:       string;
  lista_nombre:   string;
  mes_vigencia:   number | null;
  anio_vigencia:  number | null;
  fecha_vigencia: string;
  version_mes:    number;
  es_vigente:     boolean;
  estado:         string;
  precio_unidad:  number | null;
  precio_docena:  number | null;
  precio_pack:    number | null;
  precio_sugerido:string | null;
  // Calculados en el cliente
  diferencia_pesos:    number | null;
  diferencia_pct:      number | null;
}

export function useEstadisticasPrecios() {
  const [codigo,     setCodigo]     = useState('');
  const [evolucion,  setEvolucion]  = useState<PuntoEvolucion[]>([]);
  const [cargando,   setCargando]   = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const [descripcion,setDescripcion]= useState('');

  const buscarEvolucion = useCallback(async (codigoBuscado: string) => {
    const cod = codigoBuscado.trim().replace(',', '.');
    if (!cod) return;

    try {
      setCargando(true);
      setError(null);
      setEvolucion([]);
      setDescripcion('');

      // Buscar en TODAS las listas (vigentes e históricas, excluyendo anuladas)
      const { data, error: err } = await supabase
        .from('articulos_precio')
        .select(`
          precio_unidad,
          precio_docena,
          precio_pack,
          precio_sugerido,
          descripcion,
          listas_precio!inner (
            id,
            nombre,
            mes_vigencia,
            anio_vigencia,
            fecha_vigencia,
            version_mes,
            es_vigente,
            estado
          )
        `)
        .eq('codigo_normalizado', cod)
        .neq('listas_precio.estado', 'anulada')
        .order('listas_precio(fecha_vigencia)', { ascending: true });

      if (err) throw err;
      if (!data || data.length === 0) {
        setError(`No se encontró historial para el código "${cod}".`);
        return;
      }

      // Mapear y calcular diferencias
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = data as any[];

      const puntos: PuntoEvolucion[] = rows.map((row, idx) => {
        const lista = row.listas_precio;
        const precioAnterior: number | null = idx > 0 ? rows[idx - 1].precio_unidad : null;
        const precioActual:   number | null = row.precio_unidad;
        return {
          lista_id:       lista.id,
          lista_nombre:   lista.nombre,
          mes_vigencia:   lista.mes_vigencia,
          anio_vigencia:  lista.anio_vigencia,
          fecha_vigencia: lista.fecha_vigencia,
          version_mes:    lista.version_mes ?? 1,
          es_vigente:     lista.es_vigente  ?? false,
          estado:         lista.estado,
          precio_unidad:  precioActual,
          precio_docena:  row.precio_docena,
          precio_pack:    row.precio_pack,
          precio_sugerido:row.precio_sugerido,
          diferencia_pesos: idx === 0 || precioActual == null || precioAnterior == null ? null
            : Math.round((precioActual - precioAnterior) * 100) / 100,
          diferencia_pct: idx === 0 || precioActual == null || precioAnterior == null || precioAnterior === 0 ? null
            : Math.round(((precioActual - precioAnterior) / precioAnterior) * 10000) / 100,
        };
      });

      setEvolucion(puntos);
      setDescripcion(rows[0]?.descripcion ?? '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al buscar evolución.');
    } finally {
      setCargando(false);
    }
  }, []);

  const buscar = useCallback(() => {
    buscarEvolucion(codigo);
  }, [codigo, buscarEvolucion]);

  // Resumen estadístico
  const precios = evolucion.map(p => p.precio_unidad).filter((p): p is number => p != null);
  const resumen = precios.length >= 2 ? {
    precio_min:      Math.min(...precios),
    precio_max:      Math.max(...precios),
    variacion_total: Math.round((precios[precios.length - 1] - precios[0]) * 100) / 100,
    variacion_pct:   precios[0] > 0
      ? Math.round(((precios[precios.length - 1] - precios[0]) / precios[0]) * 10000) / 100
      : null,
    cantidad_listas: evolucion.length,
  } : null;

  return {
    codigo, setCodigo,
    descripcion,
    evolucion,
    resumen,
    cargando,
    error,
    buscar,
    formatearPrecio,
  };
}
