// src/hooks/useBusqueda.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { busquedaService, listasService } from '../lib/preciosService';
import type { PrecioVigente, PrecioEspecialVinculado } from '../types';

const DEBOUNCE_MS = 350;

export function useBusqueda() {
  const [query,    setQuery]    = useState('');
  const [rubro,    setRubro]    = useState('');
  const [rubros,   setRubros]   = useState<string[]>([]);
  const [resultados, setResultados] = useState<PrecioVigente[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<PrecioVigente | null>(null);
  const [especiales,   setEspeciales]   = useState<PrecioEspecialVinculado[]>([]);
  const [cargandoEspeciales, setCargandoEspeciales] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cargar rubros al montar
  useEffect(() => {
    listasService.getRubros()
      .then((data) => setRubros(data.map((r) => r.rubro)))
      .catch(() => setRubros([]));
  }, []);

  // Búsqueda con debounce
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    // No buscar si no hay query ni rubro
    if (!query.trim() && !rubro) {
      setResultados([]);
      return;
    }

    timerRef.current = setTimeout(async () => {
      try {
        setCargando(true);
        setError(null);
        const data = await busquedaService.buscar({
          query: query.trim() || undefined,
          rubro: rubro       || undefined,
          limit: 80,
        });
        setResultados(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error al buscar.');
        setResultados([]);
      } finally {
        setCargando(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, rubro]);

  // Cargar precios especiales cuando se selecciona un artículo
  const seleccionar = useCallback(async (articulo: PrecioVigente | null) => {
    setSeleccionado(articulo);
    setEspeciales([]);
    if (!articulo?.tiene_precio_especial) return;
    try {
      setCargandoEspeciales(true);
      const data = await busquedaService.getPreciosEspeciales(articulo.codigo_normalizado);
      setEspeciales(data);
    } catch {
      setEspeciales([]);
    } finally {
      setCargandoEspeciales(false);
    }
  }, []);

  const limpiar = useCallback(() => {
    setQuery('');
    setRubro('');
    setResultados([]);
    setSeleccionado(null);
    setEspeciales([]);
  }, []);

  return {
    query, setQuery,
    rubro, setRubro,
    rubros,
    resultados,
    cargando,
    error,
    seleccionado,
    especiales,
    cargandoEspeciales,
    seleccionar,
    limpiar,
  };
}
