// src/hooks/useConfiguracion.ts
import { useState, useEffect, useCallback } from 'react';
import { configuracionService } from '../lib/preciosService';
import type { ConfiguracionComercial } from '../types';

export function useConfiguracion() {
  const [configs,   setConfigs]   = useState<ConfiguracionComercial[]>([]);
  const [activa,    setActiva]    = useState<ConfiguracionComercial | null>(null);
  const [cargando,  setCargando]  = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [exito,     setExito]     = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const [todas, act] = await Promise.all([
        configuracionService.getAll(),
        configuracionService.getActiva(),
      ]);
      setConfigs(todas as ConfiguracionComercial[]);
      setActiva(act as ConfiguracionComercial | null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar configuración.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const guardar = useCallback(async (
    datos: Omit<ConfiguracionComercial, 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ) => {
    setGuardando(true);
    setError(null);
    setExito(null);
    try {
      await configuracionService.upsert(datos);
      setExito('Configuración guardada correctamente.');
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar.');
    } finally {
      setGuardando(false);
    }
  }, [cargar]);

  const activar = useCallback(async (id: string) => {
    try {
      setError(null);
      await configuracionService.activar(id);
      await cargar();
      setExito('Configuración activada.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al activar.');
    }
  }, [cargar]);

  const eliminar = useCallback(async (id: string) => {
    try {
      setError(null);
      await configuracionService.eliminar(id);
      await cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar.');
    }
  }, [cargar]);

  return {
    configs, activa, cargando, guardando, error, exito,
    guardar, activar, eliminar, recargar: cargar,
  };
}
