// src/hooks/usePendientes.ts
import { useState, useEffect, useCallback } from 'react';
import { pendientesService } from '../lib/preciosService';
import { supabase } from '../lib/supabase';
import type { ArticuloPendiente, EstadoPendiente } from '../types';

export function usePendientes() {
  const [pendientes,  setPendientes]  = useState<ArticuloPendiente[]>([]);
  const [filtroEstado,setFiltroEstado]= useState<EstadoPendiente | null>('pendiente');
  const [cargando,    setCargando]    = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [guardando,   setGuardando]   = useState<string | null>(null); // id en proceso

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      const data = await pendientesService.getPendientes(filtroEstado);
      setPendientes(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar pendientes.');
    } finally {
      setCargando(false);
    }
  }, [filtroEstado]);

  useEffect(() => { cargar(); }, [cargar]);

  /** Actualizar un campo de corrección localmente Y en BD */
  const actualizarCampo = useCallback(async (
    id: string,
    campo: keyof Pick<ArticuloPendiente,
      'codigo_corregido' | 'descripcion_corregida' | 'precio_corregido' |
      'color_corregido'  | 'talle_corregido'       | 'rubro_corregido'>,
    valor: string | number | null
  ) => {
    // Actualizar local inmediatamente (optimistic)
    setPendientes((prev) =>
      prev.map((p) => p.id === id ? { ...p, [campo]: valor } : p)
    );
    // Persistir en BD
    try {
      await pendientesService.actualizarCampos(id, { [campo]: valor });
    } catch {
      // Si falla, la próxima recarga sincroniza
    }
  }, []);

  /** Corregir y guardar como artículo válido */
  const corregir = useCallback(async (pendiente: ArticuloPendiente) => {
    setGuardando(pendiente.id);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Sin sesión activa.');

      const { data: perfil } = await supabase
        .from('usuarios_perfil')
        .select('id')
        .eq('user_id', session.user.id)
        .single();

      if (!perfil) throw new Error('Perfil no encontrado.');

      await pendientesService.corregir(pendiente, perfil.id as string);

      // Actualizar lista local
      setPendientes((prev) =>
        prev.map((p) =>
          p.id === pendiente.id
            ? { ...p, estado: 'corregido' as EstadoPendiente, corregido_at: new Date().toISOString() }
            : p
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al corregir.');
    } finally {
      setGuardando(null);
    }
  }, []);

  /** Descartar definitivamente */
  const descartar = useCallback(async (id: string) => {
    setGuardando(id);
    setError(null);
    try {
      await pendientesService.descartar(id);
      setPendientes((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, estado: 'descartado' as EstadoPendiente } : p
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al descartar.');
    } finally {
      setGuardando(null);
    }
  }, []);

  const total     = pendientes.length;
  const pendientesCount = pendientes.filter(p => p.estado === 'pendiente').length;

  return {
    pendientes,
    filtroEstado, setFiltroEstado,
    cargando,
    error,
    guardando,
    total,
    pendientesCount,
    actualizarCampo,
    corregir,
    descartar,
    recargar: cargar,
  };
}
