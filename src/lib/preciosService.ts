// src/lib/preciosService.ts
// Todas las queries a Supabase centralizadas acá.
// importacionService guarda DIRECTO a Supabase — sin Edge Functions.

import { supabase } from './supabase';
import type {
  ListaPrecio, ArticuloPrecio, PrecioVigente,
  FilaComparativo, ResultadoComparativo,
  LogImportacion, UsuarioPerfil, UserRol,
  ArticuloPendiente, EstadoPendiente,
} from '../types';
import type { ArticuloConError } from '../types/importador';
import type {
  PayloadImportarLista, RespuestaImportarLista, FormularioNuevaLista,
  ArticuloParaInsertar,
} from '../types/importador';

// ------------------------------------------------------------------
// LISTAS DE PRECIO
// ------------------------------------------------------------------

export const listasService = {

  async getAll(): Promise<ListaPrecio[]> {
    const { data, error } = await supabase
      .from('listas_precio').select('*')
      .order('fecha_carga', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async getVigentes(): Promise<ListaPrecio[]> {
    const { data, error } = await supabase
      .from('listas_precio').select('*')
      .eq('estado', 'vigente')
      .order('fecha_vigencia', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async getHistorial(proveedor: string, tipo: string): Promise<ListaPrecio[]> {
    const { data, error } = await supabase
      .from('listas_precio').select('*')
      .eq('proveedor', proveedor).eq('tipo', tipo)
      .order('fecha_vigencia', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async anular(listaId: string): Promise<void> {
    const { error } = await supabase
      .from('listas_precio').update({ estado: 'anulada' }).eq('id', listaId);
    if (error) throw error;
  },

  async getArticulos(listaId: string): Promise<ArticuloPrecio[]> {
    const { data, error } = await supabase
      .from('articulos_precio').select('*').eq('lista_id', listaId)
      .order('rubro', { ascending: true, nullsFirst: false })
      .order('codigo_normalizado', { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async getRubros(): Promise<Array<{ rubro: string; cantidad: number }>> {
    const { data, error } = await supabase.rpc('get_rubros_vigentes');
    if (error) throw error;
    return data ?? [];
  },

  /** Verifica si ya existe una lista normal del mismo proveedor/mes/año.
   *  Devuelve la lista con mayor version_mes si hay varias. */
  async existeListaMensual(
    proveedor: string, mes: number, anio: number
  ): Promise<ListaPrecio | null> {
    const { data, error } = await supabase
      .from('listas_precio').select('*')
      .eq('proveedor',    proveedor)
      .eq('tipo',         'normal')
      .eq('mes_vigencia', mes)
      .eq('anio_vigencia', anio)
      .neq('estado',      'anulada')
      .order('version_mes', { ascending: false })
      .limit(1).single();
    if (error) return null;
    return data ?? null;
  },

  /** Obtiene el siguiente número de versión para un mes/año dado */
  async getSiguienteVersion(
    proveedor: string, mes: number, anio: number
  ): Promise<number> {
    const { data } = await supabase
      .from('listas_precio').select('version_mes')
      .eq('proveedor',     proveedor)
      .eq('tipo',          'normal')
      .eq('mes_vigencia',  mes)
      .eq('anio_vigencia', anio)
      .neq('estado',       'anulada')
      .order('version_mes', { ascending: false })
      .limit(1).single();
    return data ? ((data.version_mes as number) + 1) : 1;
  },

  /** Lista normal vigente actual (la de mayor fecha_vigencia con es_vigente=true) */
  async getListaVigenteActual(proveedor = 'Cocot'): Promise<ListaPrecio | null> {
    const { data, error } = await supabase
      .from('listas_precio').select('*')
      .eq('proveedor',  proveedor)
      .eq('tipo',       'normal')
      .eq('es_vigente', true)
      .limit(1).single();
    if (error) return null;
    return data ?? null;
  },
};

// ------------------------------------------------------------------
// BÚSQUEDA DE PRECIOS
// ------------------------------------------------------------------

export const busquedaService = {

  async buscar(params: {
    query?: string; rubro?: string; linea?: string;
    tipos?: ListaPrecio['tipo'][]; limit?: number; offset?: number;
  }): Promise<PrecioVigente[]> {
    const { data, error } = await supabase.rpc('buscar_precios', {
      p_query:     params.query  ?? null,
      p_rubro:     params.rubro  ?? null,
      p_linea:     params.linea  ?? null,
      p_tipo_list: params.tipos  ?? ['normal', 'especial', 'oportunidad', 'mayorista'],
      p_limit:     params.limit  ?? 50,
      p_offset:    params.offset ?? 0,
    });
    if (error) throw error;
    return data ?? [];
  },

  /**
   * Búsqueda exacta por código_normalizado.
   * Devuelve solo artículos cuyo código coincide exactamente.
   */
  async buscarPorCodigoExacto(codigo: string): Promise<PrecioVigente[]> {
    const { data, error } = await supabase
      .from('articulos_precio')
      .select(`
        *,
        listas_precio!inner (
          id, nombre, tipo, proveedor, fecha_vigencia, iva_incluido, factor_iva, estado
        )
      `)
      .eq('codigo_normalizado', codigo.trim())
      .eq('listas_precio.estado', 'vigente');
    if (error) throw error;
    if (!data || data.length === 0) return [];

    // Transformar al formato PrecioVigente
    return data.map((row: Record<string, unknown>) => {
      const lista = row.listas_precio as Record<string, unknown>;
      return {
        ...row,
        lista_id:              lista.id,
        lista_nombre:          lista.nombre,
        lista_tipo:            lista.tipo,
        proveedor:             lista.proveedor,
        fecha_vigencia:        lista.fecha_vigencia,
        iva_incluido:          lista.iva_incluido,
        factor_iva:            lista.factor_iva,
        tiene_precio_especial: false,
      } as PrecioVigente;
    });
  },

  /**
   * Búsqueda exacta por código incluyendo listas históricas.
   * Devuelve artículos de listas vigentes Y históricas, marcando cada uno.
   * Excluye listas anuladas.
   */
  async buscarCodigoEnHistorico(codigo: string): Promise<import('../types').PrecioVigente[]> {
    const { data, error } = await supabase
      .from('articulos_precio')
      .select(`
        *,
        listas_precio!inner (
          id, nombre, tipo, proveedor, fecha_vigencia, iva_incluido, factor_iva, estado, es_vigente
        )
      `)
      .eq('codigo_normalizado', codigo.trim())
      .in('listas_precio.estado', ['vigente', 'historica'])
      .order('listas_precio(fecha_vigencia)', { ascending: false })
      .limit(20);

    if (error) throw error;
    if (!data || data.length === 0) return [];

    return data.map((row: Record<string, unknown>) => {
      const lista = row.listas_precio as Record<string, unknown>;
      const esHistorico = lista.estado !== 'vigente';
      return {
        ...row,
        lista_id:              lista.id,
        lista_nombre:          lista.nombre,
        lista_tipo:            lista.tipo,
        proveedor:             lista.proveedor,
        fecha_vigencia:        lista.fecha_vigencia,
        iva_incluido:          lista.iva_incluido,
        factor_iva:            lista.factor_iva,
        tiene_precio_especial: false,
        lista_estado:          lista.estado,
        es_historico:          esHistorico,
      } as import('../types').PrecioVigente;
    });
  },

  /**
   * Búsqueda por descripción/rubro incluyendo listas históricas.
   * Usado cuando el checkbox "incluir no vigentes" está activo.
   */
  async buscarEnHistorico(params: {
    query?: string; rubro?: string; limit?: number;
  }): Promise<import('../types').PrecioVigente[]> {
    let q = supabase
      .from('articulos_precio')
      .select(`
        *,
        listas_precio!inner (
          id, nombre, tipo, proveedor, fecha_vigencia, iva_incluido, factor_iva, estado
        )
      `)
      .in('listas_precio.estado', ['vigente', 'historica'])
      .order('listas_precio(fecha_vigencia)', { ascending: false })
      .limit(params.limit ?? 80);

    if (params.query) q = q.ilike('descripcion', `%${params.query}%`);
    if (params.rubro) q = q.ilike('rubro', `%${params.rubro}%`);

    const { data, error } = await q;
    if (error) throw error;
    if (!data) return [];

    return data.map((row: Record<string, unknown>) => {
      const lista = row.listas_precio as Record<string, unknown>;
      return {
        ...row,
        lista_id:              lista.id,
        lista_nombre:          lista.nombre,
        lista_tipo:            lista.tipo,
        proveedor:             lista.proveedor,
        fecha_vigencia:        lista.fecha_vigencia,
        iva_incluido:          lista.iva_incluido,
        factor_iva:            lista.factor_iva,
        tiene_precio_especial: false,
        lista_estado:          lista.estado,
        es_historico:          lista.estado !== 'vigente',
      } as import('../types').PrecioVigente;
    });
  },

  async getPreciosEspeciales(codigoNormalizado: string) {
    const { data, error } = await supabase.rpc(
      'get_precios_especiales_de_codigo',
      { p_codigo_normalizado: codigoNormalizado }
    );
    if (error) throw error;
    return data ?? [];
  },
};

// ------------------------------------------------------------------
// COMPARATIVO
// ------------------------------------------------------------------

export const comparativoService = {

  async comparar(listaAnteriorId: string, listaActualId: string): Promise<ResultadoComparativo> {
    const [{ data: anterior, error: errA }, { data: actual, error: errB }] =
      await Promise.all([
        supabase.from('listas_precio').select('id, nombre, fecha_vigencia, tipo')
          .eq('id', listaAnteriorId).single(),
        supabase.from('listas_precio').select('id, nombre, fecha_vigencia, tipo')
          .eq('id', listaActualId).single(),
      ]);

    if (errA || errB || !anterior || !actual)
      throw new Error('No se encontraron las listas seleccionadas.');

    const { data: filas, error } = await supabase.rpc('comparar_listas', {
      p_lista_anterior_id: listaAnteriorId,
      p_lista_actual_id:   listaActualId,
    });
    if (error) throw error;

    const filasTyped = (filas ?? []) as FilaComparativo[];
    const nuevos     = filasTyped.filter((f) => f.es_nuevo).length;
    const eliminados = filasTyped.filter((f) => f.fue_eliminado).length;
    const conCambio  = filasTyped.filter(
      (f) => !f.es_nuevo && !f.fue_eliminado && f.porcentaje_aumento !== null
    );
    const porcentajes = conCambio
      .map((f) => f.porcentaje_aumento).filter((p): p is number => p !== null);
    const promedioAumento = porcentajes.length > 0
      ? Math.round((porcentajes.reduce((a, b) => a + b, 0) / porcentajes.length) * 100) / 100
      : null;

    return {
      lista_anterior: anterior as Pick<ListaPrecio, 'id' | 'nombre' | 'fecha_vigencia' | 'tipo'>,
      lista_actual:   actual   as Pick<ListaPrecio, 'id' | 'nombre' | 'fecha_vigencia' | 'tipo'>,
      filas: filasTyped,
      resumen: {
        total: filasTyped.length, nuevos, eliminados,
        con_aumento: conCambio.filter((f) => (f.porcentaje_aumento ?? 0) > 0).length,
        con_baja:    conCambio.filter((f) => (f.porcentaje_aumento ?? 0) < 0).length,
        sin_cambio:  conCambio.filter((f) => f.porcentaje_aumento === 0).length,
        porcentaje_promedio: promedioAumento,
      },
    };
  },
};

// ------------------------------------------------------------------
// IMPORTACIÓN — directo a Supabase, sin Edge Function
// ------------------------------------------------------------------

export const importacionService = {

  /**
   * Guarda una lista mensual unificada con todos sus artículos.
   * Crea UNA fila en listas_precio y N filas en articulos_precio.
   * Si tipo=normal, marca las listas normales anteriores como históricas.
   */
  async guardarListaConsolidada(
    listaDatos: FormularioNuevaLista,
    articulos: ArticuloParaInsertar[],
    archivosNombres: string[],
  ): Promise<RespuestaImportarLista> {

    // 1. Obtener usuario actual
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('No hay sesión activa.');

    const { data: perfil, error: perfilError } = await supabase
      .from('usuarios_perfil').select('id').eq('user_id', session.user.id).single();
    if (perfilError || !perfil) throw new Error('No se encontró el perfil de usuario.');

    // 2. Insertar la lista
    const { data: lista, error: listaError } = await supabase
      .from('listas_precio')
      .insert({
        proveedor:      listaDatos.proveedor,
        nombre:         listaDatos.nombre,
        tipo:           listaDatos.tipo,
        fecha_vigencia: listaDatos.fecha_vigencia,
        archivo_origen: archivosNombres.join(', '),
        estado:         'vigente',
        mes_vigencia:   listaDatos.mes_vigencia   ?? null,
        anio_vigencia:  listaDatos.anio_vigencia  ?? null,
        version_mes:    listaDatos.version_mes    ?? 1,
        es_vigente:     false,
        observaciones:  listaDatos.observaciones ?? null,
        cargado_por:    perfil.id,
        condicion_pago: listaDatos.condicion_pago ?? null,
        minimo_compra:  listaDatos.minimo_compra  ?? null,
        iva_incluido:   listaDatos.iva_incluido,
        factor_iva:     listaDatos.factor_iva,
      })
      .select('id').single();

    if (listaError || !lista) {
      throw new Error(`Error al crear la lista: ${listaError?.message}`);
    }

    const listaId = lista.id as string;

    // 3. Insertar artículos en lotes de 500
    const LOTE = 500;
    let insertados = 0;

    for (let i = 0; i < articulos.length; i += LOTE) {
      const lote = articulos.slice(i, i + LOTE).map((art) => ({
        lista_id:             listaId,
        codigo_original:      art.codigo_original,
        codigo_normalizado:   art.codigo_normalizado,
        descripcion:          art.descripcion,
        rubro:                art.rubro,
        linea:                art.linea,
        color:                art.color,
        talle:                art.talle,
        precio_unidad:        art.precio_unidad,
        precio_pack:          art.precio_pack,
        precio_pack_cantidad: art.precio_pack_cantidad,
        precio_docena:        art.precio_docena,
        precio_sugerido:      art.precio_sugerido,
        precio_sugerido_num:  art.precio_sugerido_num,
        minimo_compra:        art.minimo_compra,
        condicion_pago:       art.condicion_pago,
        origen_hoja:          art.origen_hoja,
        fila_origen:          art.fila_origen,
        // origen_archivo y familia se guardan en observaciones por ahora
        // ya que el schema base no tiene esas columnas todavía.
        // Cuando se agreguen al schema, mover acá.
        observaciones: [art.familia, art.origen_archivo].filter(Boolean).join(' | '),
      }));

      const { error: artError } = await supabase
        .from('articulos_precio').insert(lote);

      if (artError) {
        // Rollback: borrar la lista (CASCADE borra los artículos parciales)
        await supabase.from('listas_precio').delete().eq('id', listaId);
        throw new Error(`Error al insertar artículos (lote ${i / LOTE + 1}): ${artError.message}`);
      }

      insertados += lote.length;
    }

    // 4. Si tipo=normal: gestionar vigencia comparando fecha_vigencia
    let marcadas = 0;
    if (listaDatos.tipo === 'normal') {
      const nuevaFecha = listaDatos.fecha_vigencia;  // "YYYY-MM-DD"

      // Buscar todas las listas normales vigentes del mismo proveedor (excepto la nueva)
      const { data: existentes } = await supabase
        .from('listas_precio')
        .select('id, fecha_vigencia, es_vigente, anio_vigencia, mes_vigencia, version_mes')
        .eq('proveedor', listaDatos.proveedor)
        .eq('tipo', 'normal')
        .eq('estado', 'vigente')
        .neq('id', listaId);

      if (existentes && existentes.length > 0) {
        const anteriores = existentes.filter(
          (l) => (l.fecha_vigencia as string) < nuevaFecha
        );
        const igualesMes  = existentes.filter(
          (l) => (l.fecha_vigencia as string) === nuevaFecha
        );
        const masNuevas   = existentes.filter(
          (l) => (l.fecha_vigencia as string) > nuevaFecha
        );

        if (masNuevas.length > 0) {
          // CASO: la lista que se está cargando es HISTÓRICA (hay listas más nuevas)
          // Guardar como histórica, no afectar la vigente actual
          await supabase.from('listas_precio')
            .update({ estado: 'historica', es_vigente: false })
            .eq('id', listaId);
          // No marcar históricas las otras listas — son más nuevas
          marcadas = 0;
        } else {
          // CASO: la lista nueva es la más reciente — se convierte en vigente
          // Marcar como históricas las anteriores
          if (anteriores.length > 0) {
            const idsAnteriores = anteriores.map((l) => l.id as string);
            await supabase.from('listas_precio')
              .update({ estado: 'historica', es_vigente: false })
              .in('id', idsAnteriores);
            marcadas = idsAnteriores.length;
          }
          // Las del mismo mes pasan a versión anterior (estado vigente pero es_vigente=false)
          if (igualesMes.length > 0) {
            const idsIguales = igualesMes.map((l) => l.id as string);
            await supabase.from('listas_precio')
              .update({ es_vigente: false })
              .in('id', idsIguales);
          }
          // La nueva es la vigente actual
          await supabase.from('listas_precio')
            .update({ es_vigente: true })
            .eq('id', listaId);
        }
      } else {
        // No hay otras listas normales — esta es la única vigente
        await supabase.from('listas_precio')
          .update({ es_vigente: true })
          .eq('id', listaId);
      }
    }

    // 5. Registrar en log
    const { data: log } = await supabase
      .from('log_importaciones')
      .insert({
        lista_id:         listaId,
        usuario_id:       perfil.id,
        archivo_nombre:   archivosNombres.join(', '),
        filas_totales:    articulos.length,
        filas_importadas: insertados,
        filas_ignoradas:  0,
        filas_error:      0,
        errores_detalle:  [],
      })
      .select('id').single();

    return {
      ok:                        true,
      lista_id:                  listaId,
      articulos_insertados:      insertados,
      listas_marcadas_historicas: marcadas,
      log_id:                    log?.id,
    };
  },

  async getLogs(limit = 20): Promise<LogImportacion[]> {
    const { data, error } = await supabase
      .from('log_importaciones').select('*')
      .order('fecha', { ascending: false }).limit(limit);
    if (error) throw error;
    return data ?? [];
  },

  // Mantener confirmarImportacion como alias por compatibilidad con código existente
  async confirmarImportacion(payload: PayloadImportarLista): Promise<RespuestaImportarLista> {
    return importacionService.guardarListaConsolidada(
      payload.lista_datos,
      payload.articulos,
      [payload.archivo_nombre],
    );
  },
};

// ------------------------------------------------------------------
// USUARIOS (solo admin)
// ------------------------------------------------------------------

export const usuariosService = {

  async getAll(): Promise<UsuarioPerfil[]> {
    const { data, error } = await supabase
      .from('usuarios_perfil').select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async updateRol(id: string, rol: UserRol): Promise<void> {
    const { error } = await supabase
      .from('usuarios_perfil').update({ rol }).eq('id', id);
    if (error) throw error;
  },

  async toggleActivo(id: string, activo: boolean): Promise<void> {
    const { error } = await supabase
      .from('usuarios_perfil').update({ activo }).eq('id', id);
    if (error) throw error;
  },
};

// ------------------------------------------------------------------
// CONFIGURACIÓN COMERCIAL
// ------------------------------------------------------------------

export const configuracionService = {

  async getAll() {
    const { data, error } = await supabase
      .from('configuracion_comercial')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async getActiva() {
    const { data, error } = await supabase
      .from('configuracion_comercial')
      .select('*')
      .eq('activo', true)
      .limit(1)
      .single();
    // Si no hay activa, devolver null sin tirar error
    if (error?.code === 'PGRST116') return null;
    if (error) throw error;
    return data ?? null;
  },

  async upsert(config: Omit<import('../types').ConfiguracionComercial, 'id' | 'created_at' | 'updated_at'> & { id?: string }) {
    const { data, error } = await supabase
      .from('configuracion_comercial')
      .upsert(config)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  },

  async activar(id: string) {
    // Desactivar todas, luego activar la elegida
    await supabase
      .from('configuracion_comercial')
      .update({ activo: false })
      .neq('id', id);
    const { error } = await supabase
      .from('configuracion_comercial')
      .update({ activo: true })
      .eq('id', id);
    if (error) throw error;
  },

  async eliminar(id: string) {
    const { error } = await supabase
      .from('configuracion_comercial')
      .delete()
      .eq('id', id);
    if (error) throw error;
  },
};

// ------------------------------------------------------------------
// PENDIENTES DE CORRECCIÓN
// ------------------------------------------------------------------

export const pendientesService = {

  /** Guardar errores de importación como pendientes en BD */
  async guardarPendientes(
    listaId: string,
    errores: ArticuloConError[]
  ): Promise<number> {
    if (errores.length === 0) return 0;

    const filas = errores.map((e) => ({
      lista_id:              listaId,
      archivo_origen:        e.archivo_origen,
      fila_original:         e.fila_original,
      datos_originales_json: {
        codigo:      e.codigo_detectado,
        descripcion: e.descripcion_detectada,
        precio:      e.precio_detectado,
        motivo:      e.motivo_error,
      },
      codigo_detectado:      e.codigo_detectado      || null,
      descripcion_detectada: e.descripcion_detectada || null,
      precio_detectado:      e.precio_detectado      || null,
      color_detectado:       null,
      talle_detectado:       null,
      rubro_detectado:       null,
      motivo_error:          e.motivo_error,
      estado:                'pendiente',
    }));

    const LOTE = 200;
    let insertados = 0;
    for (let i = 0; i < filas.length; i += LOTE) {
      const { error } = await supabase
        .from('articulos_importacion_error')
        .insert(filas.slice(i, i + LOTE));
      if (error) throw error;
      insertados += Math.min(LOTE, filas.length - i);
    }
    return insertados;
  },

  /** Obtener pendientes — admin ve todos, local solo lee */
  async getPendientes(soloEstado: EstadoPendiente | null = 'pendiente'): Promise<ArticuloPendiente[]> {
    let q = supabase
      .from('articulos_importacion_error')
      .select(`
        *,
        listas_precio ( nombre )
      `)
      .order('created_at', { ascending: false });

    if (soloEstado) q = q.eq('estado', soloEstado);

    const { data, error } = await q;
    if (error) throw error;

    return (data ?? []).map((row) => ({
      ...row,
      lista_nombre: (row.listas_precio as { nombre: string } | null)?.nombre ?? null,
    })) as ArticuloPendiente[];
  },

  /** Guardar corrección: inserta artículo válido + marca como corregido */
  async corregir(
    pendiente: ArticuloPendiente,
    perfilId: string
  ): Promise<void> {
    if (!pendiente.lista_id) throw new Error('El pendiente no tiene lista asociada.');

    const codigo = pendiente.codigo_corregido || pendiente.codigo_detectado;
    const descripcion = pendiente.descripcion_corregida || pendiente.descripcion_detectada;
    const precio = pendiente.precio_corregido ?? parseFloat(pendiente.precio_detectado ?? '0') ?? null;

    if (!codigo || !descripcion) throw new Error('Código y descripción son obligatorios.');

    // 1. Insertar como artículo válido
    const { error: artError } = await supabase
      .from('articulos_precio')
      .insert({
        lista_id:           pendiente.lista_id,
        codigo_original:    codigo,
        codigo_normalizado: codigo.trim().replace(',', '.'),
        descripcion:        descripcion,
        rubro:              pendiente.rubro_corregido  || pendiente.rubro_detectado  || null,
        color:              pendiente.color_corregido  || pendiente.color_detectado  || null,
        talle:              pendiente.talle_corregido  || pendiente.talle_detectado  || null,
        precio_unidad:      precio || null,
        origen_hoja:        pendiente.archivo_origen   || null,
        fila_origen:        pendiente.fila_original,
        observaciones:      'Corregido manualmente desde bandeja de pendientes',
      });

    if (artError) throw artError;

    // 2. Marcar pendiente como corregido
    const { error: updError } = await supabase
      .from('articulos_importacion_error')
      .update({
        estado:        'corregido',
        corregido_por: perfilId,
        corregido_at:  new Date().toISOString(),
      })
      .eq('id', pendiente.id);

    if (updError) throw updError;
  },

  /** Descartar un pendiente */
  async descartar(id: string): Promise<void> {
    const { error } = await supabase
      .from('articulos_importacion_error')
      .update({ estado: 'descartado' })
      .eq('id', id);
    if (error) throw error;
  },

  /** Actualizar campos de corrección (sin corregir todavía) */
  async actualizarCampos(
    id: string,
    campos: Partial<Pick<ArticuloPendiente,
      'codigo_corregido' | 'descripcion_corregida' | 'precio_corregido' |
      'color_corregido'  | 'talle_corregido'       | 'rubro_corregido'>>
  ): Promise<void> {
    const { error } = await supabase
      .from('articulos_importacion_error')
      .update(campos)
      .eq('id', id);
    if (error) throw error;
  },

  /** Cantidad de pendientes activos */
  async contarPendientes(): Promise<number> {
    const { count, error } = await supabase
      .from('articulos_importacion_error')
      .select('id', { count: 'exact', head: true })
      .eq('estado', 'pendiente');
    if (error) return 0;
    return count ?? 0;
  },
};
