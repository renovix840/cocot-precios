// src/hooks/useHistorial.ts
import { useState, useEffect, useCallback } from 'react';
import { listasService } from '../lib/preciosService';
import type { ListaPrecio, ListaTipo, ListaEstado } from '../types';

export interface FiltrosHistorial {
  tipo:      ListaTipo | '';
  estado:    ListaEstado | '';
  proveedor: string;
  busqueda:  string;
}

const FILTROS_INIT: FiltrosHistorial = {
  tipo: '', estado: '', proveedor: '', busqueda: '',
};

export function useHistorial() {
  const [listas,   setListas]   = useState<ListaPrecio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const [filtros,  setFiltros]  = useState<FiltrosHistorial>(FILTROS_INIT);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await listasService.getAll();
      setListas(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar historial.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const anular = useCallback(async (id: string) => {
    await listasService.anular(id);
    await cargar();
  }, [cargar]);

  const listasFiltradas = listas.filter((l) => {
    if (filtros.tipo      && l.tipo      !== filtros.tipo)      return false;
    if (filtros.estado    && l.estado    !== filtros.estado)    return false;
    if (filtros.proveedor && !l.proveedor.toLowerCase().includes(filtros.proveedor.toLowerCase())) return false;
    if (filtros.busqueda  && !l.nombre.toLowerCase().includes(filtros.busqueda.toLowerCase()))     return false;
    return true;
  });

  return {
    listas: listasFiltradas,
    todasLasListas: listas,
    cargando,
    error,
    filtros,
    setFiltros,
    anular,
    recargar: cargar,
  };
}
