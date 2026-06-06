// src/hooks/useComparativo.ts
import { useState, useCallback } from 'react';
import { comparativoService, listasService } from '../lib/preciosService';
import type { ResultadoComparativo, ListaPrecio, FilaComparativo } from '../types';

export type FiltroComparativo = 'todos' | 'aumentos' | 'bajas' | 'nuevos' | 'eliminados';

export function useComparativo() {
  const [listas,    setListas]    = useState<ListaPrecio[]>([]);
  const [resultado, setResultado] = useState<ResultadoComparativo | null>(null);
  const [cargando,  setCargando]  = useState(false);
  const [cargandoListas, setCargandoListas] = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [filtro,    setFiltro]    = useState<FiltroComparativo>('todos');
  const [filtroPorRubro, setFiltroPorRubro] = useState('');
  const [idA, setIdA] = useState('');
  const [idB, setIdB] = useState('');

  const cargarListas = useCallback(async () => {
    try {
      setCargandoListas(true);
      const data = await listasService.getAll();
      // Solo listas con artículos (normal + especial), excluir anuladas
      setListas(data.filter((l) => l.estado !== 'anulada'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar listas.');
    } finally {
      setCargandoListas(false);
    }
  }, []);

  const comparar = useCallback(async () => {
    if (!idA || !idB || idA === idB) {
      setError('Seleccioná dos listas distintas para comparar.');
      return;
    }
    try {
      setCargando(true);
      setError(null);
      const res = await comparativoService.comparar(idA, idB);
      setResultado(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al comparar listas.');
    } finally {
      setCargando(false);
    }
  }, [idA, idB]);

  const filasFiltradas: FilaComparativo[] = (resultado?.filas ?? []).filter((f) => {
    // Filtro de tipo
    if (filtro === 'aumentos'  && !(!f.es_nuevo && !f.fue_eliminado && (f.porcentaje_aumento ?? 0) > 0)) return false;
    if (filtro === 'bajas'     && !(!f.es_nuevo && !f.fue_eliminado && (f.porcentaje_aumento ?? 0) < 0)) return false;
    if (filtro === 'nuevos'    && !f.es_nuevo)     return false;
    if (filtro === 'eliminados'&& !f.fue_eliminado) return false;
    // Filtro por rubro
    if (filtroPorRubro && !(f.rubro ?? '').toLowerCase().includes(filtroPorRubro.toLowerCase())) return false;
    return true;
  });

  // Rubros únicos del comparativo para el selector de filtro
  const rubrosDisponibles = Array.from(
    new Set((resultado?.filas ?? []).map((f) => f.rubro).filter(Boolean))
  ).sort() as string[];

  return {
    listas,
    resultado,
    filasFiltradas,
    rubrosDisponibles,
    cargando,
    cargandoListas,
    error,
    filtro,
    setFiltro,
    filtroPorRubro,
    setFiltroPorRubro,
    idA, setIdA,
    idB, setIdB,
    cargarListas,
    comparar,
  };
}
