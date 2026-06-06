// src/hooks/useImportacion.ts
// Maneja múltiples archivos → una lista mensual unificada.
// Sin Edge Functions — guarda directo a Supabase.

import { useState, useCallback } from 'react';
import {
  procesarArchivoExcel,
  obtenerNombresHojas,
} from '../lib/importador/importadorExcel';
import { inferirDatosArchivo } from '../lib/importador/detector';
import { importacionService, listasService, pendientesService } from '../lib/preciosService';
import type {
  ResultadoImportacion,
  ResultadoMultiple,
  FormularioNuevaLista,
  ArticuloParaInsertar,
  RespuestaImportarLista,
} from '../types/importador';

export type EtapaImportacion =
  | 'idle'        // sin archivos
  | 'procesando'  // leyendo archivos
  | 'previa'      // mostrando resumen, esperando confirmación
  | 'guardando'   // insertando en Supabase
  | 'ok'          // guardado OK
  | 'error';      // algo falló

const MESES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];

function mesAnioAFecha(mes: number, anio: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}-01`;
}

function construirNombreLista(proveedor: string, mes: number, anio: number): string {
  return `Lista ${proveedor} ${MESES[mes - 1]} ${anio}`;
}

/** Detecta duplicados: códigos que aparecen en más de un archivo */
function detectarDuplicados(resultados: ResultadoImportacion[]): string[] {
  const vistos = new Map<string, number>();
  for (const r of resultados) {
    for (const f of r.filas) {
      if (f.tipo === 'datos' && f.es_valida && f.codigo_normalizado) {
        vistos.set(f.codigo_normalizado, (vistos.get(f.codigo_normalizado) ?? 0) + 1);
      }
    }
  }
  return Array.from(vistos.entries())
    .filter(([, count]) => count > 1)
    .map(([codigo]) => codigo);
}

/** Convierte los resultados de todos los archivos en un array plano de artículos */
function consolidarArticulos(resultados: ResultadoImportacion[]): ArticuloParaInsertar[] {
  const articulos: ArticuloParaInsertar[] = [];
  for (const r of resultados) {
    for (const f of r.filas) {
      if (f.tipo !== 'datos' || !f.es_valida) continue;
      articulos.push({
        codigo_original:      f.codigo_original!,
        codigo_normalizado:   f.codigo_normalizado!,
        descripcion:          f.descripcion!,
        rubro:                f.rubro             ?? null,
        linea:                f.linea             ?? null,
        color:                f.color             ?? null,
        talle:                f.talle             ?? null,
        precio_unidad:        f.precio_unidad     ?? null,
        precio_pack:          f.precio_pack       ?? null,
        precio_pack_cantidad: f.precio_pack_cantidad ?? null,
        precio_docena:        f.precio_docena     ?? null,
        precio_sugerido:      f.precio_sugerido   ?? null,
        precio_sugerido_num:  f.precio_sugerido_num ?? null,
        minimo_compra:        f.minimo_compra     ?? null,
        condicion_pago:       f.condicion_pago    ?? null,
        origen_hoja:          r.hoja_nombre,
        fila_origen:          f.fila_numero,
        origen_archivo:       r.archivo_nombre,
        familia:              r.familia_detectada,
      });
    }
  }
  return articulos;
}

export function useImportacion() {
  const now = new Date();

  // Formulario mensual
  const [mes,       setMes]       = useState(now.getMonth() + 1);
  const [anio,      setAnio]      = useState(now.getFullYear());
  const [version,   setVersion]   = useState(1);
  const [proveedor, setProveedor] = useState('Cocot');
  const [tipoLista, setTipoLista] = useState<FormularioNuevaLista['tipo']>('normal');
  const [observaciones, setObservaciones] = useState('');
  const [esListaVieja,  setEsListaVieja]  = useState(false);  // true si la fecha es < lista vigente actual

  // Estado del proceso
  const [etapa,           setEtapa]           = useState<EtapaImportacion>('idle');
  const [resultadoMulti,  setResultadoMulti]  = useState<ResultadoMultiple | null>(null);
  const [respuesta,       setRespuesta]       = useState<RespuestaImportarLista | null>(null);
  const [mensajeError,    setMensajeError]    = useState<string | null>(null);
  const [advertenciaExistente, setAdvertenciaExistente] = useState<string | null>(null);

  /** Procesa todos los archivos seleccionados y genera el resumen consolidado */
  const procesarArchivos = useCallback(async (archivos: File[]) => {
    setEtapa('procesando');
    setMensajeError(null);
    setAdvertenciaExistente(null);

    try {
      const resultados: ResultadoImportacion[] = [];

      for (const archivo of archivos) {
        const inferido   = inferirDatosArchivo(archivo.name);
        const hojas      = await obtenerNombresHojas(archivo);
        const hojaActiva = hojas[0] ?? null;

        const nombreVersion = version > 1 ? ` v${version}` : '';
        const formDatos: FormularioNuevaLista = {
          proveedor,
          nombre:         construirNombreLista(proveedor, mes, anio) + nombreVersion,
          tipo:           tipoLista,
          fecha_vigencia: mesAnioAFecha(mes, anio),
          mes_vigencia:   mes,
          anio_vigencia:  anio,
          version_mes:    version,
          observaciones,
          iva_incluido:   false,
          factor_iva:     1.21,
        };

        const resultado = await procesarArchivoExcel(archivo, formDatos, hojaActiva);
        // Inyectar la familia detectada del nombre del archivo
        resultado.familia_detectada = inferido.nombre_sugerido
          .replace('Lista ', '').trim();

        resultados.push(resultado);
      }

      // Consolidar resumen
      const duplicados    = detectarDuplicados(resultados);
      const totalValidos  = resultados.reduce((s, r) => s + r.estadisticas.filas_validas, 0);
      const totalError    = resultados.reduce((s, r) => s + r.estadisticas.filas_con_error, 0);
      const totalIgnoradas = resultados.reduce((s, r) => s + r.estadisticas.filas_ignoradas, 0);
      const familias      = resultados.map((r) => r.familia_detectada).filter(Boolean);
      const tieneCritico  = resultados.some((r) => r.errores_criticos.length > 0);

      // Construir lista de artículos con error para revisión manual
      const articulosConError: import('../types/importador').ArticuloConError[] = [];
      for (const r of resultados) {
        for (const f of r.filas) {
          if (f.tipo === 'datos' && !f.es_valida && f.errores.length > 0) {
            articulosConError.push({
              fila_original:         f.fila_numero,
              archivo_origen:        r.archivo_nombre,
              familia:               r.familia_detectada,
              codigo_detectado:      f.codigo_original ?? '',
              descripcion_detectada: f.descripcion ?? '',
              precio_detectado:      f.precio_unidad != null ? String(f.precio_unidad) : '',
              motivo_error:          f.errores.join('; '),
              aprobado_manualmente:  false,
            });
          }
        }
      }

      const multi: ResultadoMultiple = {
        archivos: resultados,
        resumen: {
          total_archivos:          resultados.length,
          total_articulos_validos: totalValidos,
          total_articulos_error:   totalError,
          total_ignoradas:         totalIgnoradas,
          familias,
          codigos_duplicados:      duplicados,
          errores_criticos:        tieneCritico,
          articulos_con_error:     articulosConError,
        },
      };

      setResultadoMulti(multi);

      // Verificar si ya existe lista del mismo mes/año
      if (tipoLista === 'normal') {
        const existente = await listasService.existeListaMensual(proveedor, mes, anio);
        if (existente) {
          setAdvertenciaExistente(
            `Ya existe la lista "${existente.nombre}" (${existente.estado}) para ${MESES[mes-1]} ${anio}. Si confirmás, quedará como histórica.`
          );
        }
      }

      setEtapa('previa');
    } catch (e) {
      setMensajeError(e instanceof Error ? e.message : 'Error al procesar archivos.');
      setEtapa('error');
    }
  }, [mes, anio, proveedor, tipoLista, observaciones]);

  /** Confirma e inserta en Supabase */
  const confirmar = useCallback(async () => {
    if (!resultadoMulti) return;

    setEtapa('guardando');
    setMensajeError(null);

    try {
      const articulos      = consolidarArticulos(resultadoMulti.archivos);
      const archivosNombres = resultadoMulti.archivos.map((r) => r.archivo_nombre);

      const nombreVersion = version > 1 ? ` v${version}` : '';
      const listaDatos: FormularioNuevaLista = {
        proveedor,
        nombre:         construirNombreLista(proveedor, mes, anio) + nombreVersion,
        tipo:           tipoLista,
        fecha_vigencia: mesAnioAFecha(mes, anio),
        mes_vigencia:   mes,
        anio_vigencia:  anio,
        version_mes:    version,
        observaciones,
        iva_incluido:   false,
        factor_iva:     1.21,
      };

      const resp = await importacionService.guardarListaConsolidada(
        listaDatos, articulos, archivosNombres
      );

      // Persistir artículos con error en BD como pendientes
      const todosLosErrores = resultadoMulti.resumen.articulos_con_error;
      if (resp.lista_id && todosLosErrores.length > 0) {
        try {
          const persistidos = await pendientesService.guardarPendientes(
            resp.lista_id,
            todosLosErrores
          );
          resp.pendientes_guardados = persistidos;
        } catch {
          // No bloquear la importación si falla guardar pendientes
        }
      }

      setRespuesta(resp);
      setEtapa('ok');
    } catch (e) {
      setMensajeError(e instanceof Error ? e.message : 'Error al guardar en la base de datos.');
      setEtapa('error');
    }
  }, [resultadoMulti, proveedor, mes, anio, tipoLista, observaciones]);

  const reiniciar = useCallback(() => {
    setEtapa('idle');
    setResultadoMulti(null);
    setRespuesta(null);
    setMensajeError(null);
    setAdvertenciaExistente(null);
  }, []);

  return {
    // Formulario
    mes, setMes,
    anio, setAnio,
    version, setVersion,
    esListaVieja, setEsListaVieja,
    proveedor, setProveedor,
    tipoLista, setTipoLista,
    observaciones, setObservaciones,
    // Estado
    etapa,
    resultadoMulti,
    respuesta,
    mensajeError,
    advertenciaExistente,
    // Acciones
    procesarArchivos,
    confirmar,
    reiniciar,
    // Helpers
    MESES,
  };
}
