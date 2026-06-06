// src/hooks/useVtaMayorista.ts
import { useState, useEffect, useCallback } from 'react';
import { listasService, configuracionService } from '../lib/preciosService';
import { generarListaMayorista } from '../lib/calculadoraMayorista';
import type { ListaPrecio, FilaMayorista, ConfiguracionComercial } from '../types';

export function useVtaMayorista() {
  const [listas,   setListas]   = useState<ListaPrecio[]>([]);
  const [listaId,  setListaId]  = useState('');
  const [filas,    setFilas]    = useState<FilaMayorista[]>([]);
  const [config,   setConfig]   = useState<ConfiguracionComercial | null>(null);
  const [filtroRubro, setFiltroRubro] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  // Cargar listas vigentes y configuración al montar
  useEffect(() => {
    Promise.all([
      listasService.getVigentes(),
      configuracionService.getActiva(),
    ]).then(([lsts, cfg]) => {
      setListas(lsts);
      setConfig(cfg as ConfiguracionComercial | null);
      if (lsts.length > 0) setListaId(lsts[0].id);
    }).catch((e) => setError(e.message));
  }, []);

  // Generar filas cuando cambia lista o config
  const generar = useCallback(async () => {
    if (!listaId || !config) return;
    try {
      setCargando(true);
      setError(null);
      const articulos   = await listasService.getArticulos(listaId);
      const lista       = listas.find((l) => l.id === listaId);
      const generadas   = generarListaMayorista(articulos, lista?.nombre ?? '', config);
      setFilas(generadas);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al generar lista.');
    } finally {
      setCargando(false);
    }
  }, [listaId, config, listas]);

  useEffect(() => { if (listaId && config) generar(); }, [listaId, config, generar]);

  const rubrosDisponibles = Array.from(new Set(filas.map((f) => f.rubro).filter(Boolean))).sort() as string[];

  const filasFiltradas = filtroRubro
    ? filas.filter((f) => f.rubro === filtroRubro)
    : filas;

  return {
    listas, listaId, setListaId,
    filas: filasFiltradas,
    todasLasFilas: filas,
    config,
    rubrosDisponibles,
    filtroRubro, setFiltroRubro,
    cargando, error,
    generar,
  };
}
