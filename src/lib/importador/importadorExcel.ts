// =============================================================
// src/lib/importador/importadorExcel.ts
// Motor de importación Excel. Corre 100% en el browser con SheetJS.
// Sin Node.js, sin Deno, sin dependencias de servidor.
//
// Uso:
//   const hojas = await obtenerNombresHojas(archivo);
//   const resultado = await procesarArchivoExcel(archivo, datosLista);
//   // Mostrar resultado.vista_previa al admin
//   const payload = resultadoAPayload(resultado);
//   // Admin confirma → importacionService.confirmarImportacion(payload)
// =============================================================

import * as XLSX from 'xlsx';
import { normalizarCodigo, parsearPrecio, parsearSugerido } from './parsers';
import {
  detectarMapeoColumnas,
  clasificarFila,
  extraerMinimoDeFila,
} from './detector';
import type {
  FilaParseada,
  MapeoColumnas,
  ResultadoImportacion,
  FormularioNuevaLista,
  ArticuloParaInsertar,
  PayloadImportarLista,
} from '../../types/importador';

// ------------------------------------------------------------------
// API PÚBLICA
// ------------------------------------------------------------------

/**
 * Devuelve los nombres de hojas de un archivo Excel.
 * Útil para mostrar un selector de hojas al admin cuando hay más de una.
 */
export async function obtenerNombresHojas(archivo: File): Promise<string[]> {
  const buffer = await archivo.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', bookSheets: true });
  return wb.SheetNames;
}

/**
 * Procesa un archivo Excel y devuelve el resultado del parseo
 * listo para mostrar en la vista previa.
 *
 * @param archivo      File del input de carga
 * @param datosLista   Datos ingresados por el admin en el formulario
 * @param nombreHoja   Hoja a procesar (null = primera hoja)
 */
export async function procesarArchivoExcel(
  archivo: File,
  datosLista: FormularioNuevaLista,
  nombreHoja: string | null = null
): Promise<ResultadoImportacion> {

  const buffer = await archivo.arrayBuffer();
  const wb = XLSX.read(buffer, {
    type:      'array',
    cellDates: false,
    cellNF:    false,
    cellText:  false,
    raw:       true,   // valores crudos sin formato de número → crucial para precios
  });

  if (wb.SheetNames.length === 0) {
    return errorResult('El archivo no contiene hojas.', archivo.name, datosLista);
  }

  const hojaActiva = nombreHoja ?? wb.SheetNames[0];
  if (!wb.SheetNames.includes(hojaActiva)) {
    return errorResult(
      `La hoja "${hojaActiva}" no existe en el archivo.`,
      archivo.name,
      datosLista
    );
  }

  const hoja = wb.Sheets[hojaActiva];
  // header:1 → array de arrays; defval:null → celdas vacías como null; blankrows:true → preservar filas vacías
  const filasCrudas: unknown[][] = XLSX.utils.sheet_to_json(hoja, {
    header:    1,
    defval:    null,
    blankrows: true,
  });

  return procesarFilas(filasCrudas, hojaActiva, archivo.name, datosLista);
}

/**
 * Convierte ResultadoImportacion al payload para la Edge Function.
 * Solo incluye filas válidas.
 */
export function resultadoAPayload(resultado: ResultadoImportacion): PayloadImportarLista {
  const articulos: ArticuloParaInsertar[] = resultado.filas
    .filter((f) => f.tipo === 'datos' && f.es_valida)
    .map((f) => ({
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
      origen_hoja:          resultado.hoja_nombre,
      fila_origen:          f.fila_numero,
      origen_archivo:       resultado.archivo_nombre,
      familia:              resultado.familia_detectada ?? '',
    }));

  return {
    lista_datos:    resultado.lista_datos,
    archivo_nombre: resultado.archivo_nombre,
    hoja_nombre:    resultado.hoja_nombre,
    articulos,
  };
}

// ------------------------------------------------------------------
// PROCESADOR DE FILAS
// ------------------------------------------------------------------

function procesarFilas(
  filasCrudas: unknown[][],
  nombreHoja: string,
  nombreArchivo: string,
  datosLista: FormularioNuevaLista
): ResultadoImportacion {

  const filasParseadas: FilaParseada[] = [];
  const rubrosDetectados = new Set<string>();
  const advertencias: string[] = [];
  const erroresCriticos: string[] = [];

  // Estado del parser — se actualiza fila a fila
  let mapeoActual: MapeoColumnas | null = null;
  let rubroActual: string | null = null;
  let minimoActual: string | null = datosLista.minimo_compra ?? null;
  let condicionActual: string | null = datosLista.condicion_pago ?? null;
  let countEncabezados = 0;

  for (let i = 0; i < filasCrudas.length; i++) {
    const fila = extenderFila(filasCrudas[i], mapeoActual);
    const tipo = clasificarFila(fila, mapeoActual);

    switch (tipo) {

      case 'vacia':
        filasParseadas.push({ fila_numero: i, tipo: 'vacia', es_valida: false, errores: [] });
        break;

      case 'encabezado': {
        const nuevoMapeo = detectarMapeoColumnas(fila);
        if (nuevoMapeo) {
          mapeoActual = nuevoMapeo;
          countEncabezados++;
        }
        filasParseadas.push({ fila_numero: i, tipo: 'encabezado', es_valida: false, errores: [] });
        break;
      }

      case 'rubro': {
        // Texto de la sección (unir celdas no vacías)
        const textoRubro = fila
          .filter((c) => c !== null && c !== undefined && String(c).trim() !== '')
          .map((c) => String(c).trim())
          .join(' ');

        if (textoRubro) {
          rubroActual = textoRubro;
          rubrosDetectados.add(textoRubro);
        }

        // Detectar mínimo de compra dentro de la fila de rubro
        const minimo = extraerMinimoDeFila(fila);
        if (minimo) minimoActual = minimo;

        filasParseadas.push({
          fila_numero: i,
          tipo:        'rubro',
          texto_rubro: textoRubro || undefined,
          es_valida:   false,
          errores:     [],
        });
        break;
      }

      case 'metadato':
        filasParseadas.push({ fila_numero: i, tipo: 'metadato', es_valida: false, errores: [] });
        break;

      case 'datos': {
        if (!mapeoActual) {
          advertencias.push(`Fila ${i + 1}: artículo encontrado antes de detectar encabezados.`);
          filasParseadas.push({
            fila_numero: i,
            tipo:        'datos',
            es_valida:   false,
            errores:     ['Encabezado no detectado aún.'],
          });
          break;
        }

        filasParseadas.push(
          parsearFilaDatos(fila, i, mapeoActual, rubroActual, minimoActual, condicionActual)
        );
        break;
      }
    }
  }

  // Validaciones globales
  if (countEncabezados === 0) {
    erroresCriticos.push(
      'No se encontró ninguna fila de encabezados reconocible. ' +
      'Verificar que el archivo es una lista de precios Cocot válida.'
    );
  }

  const filasValidas   = filasParseadas.filter((f) => f.tipo === 'datos' && f.es_valida);
  const filasConError  = filasParseadas.filter((f) => f.tipo === 'datos' && !f.es_valida);
  const filasIgnoradas = filasParseadas.filter(
    (f) => f.tipo === 'vacia' || f.tipo === 'rubro' || f.tipo === 'encabezado'
  );

  if (filasValidas.length === 0 && erroresCriticos.length === 0) {
    erroresCriticos.push('No se encontraron artículos válidos para importar.');
  }

  return {
    lista_datos:       datosLista,
    archivo_nombre:    nombreArchivo,
    familia_detectada: '',            // el hook lo rellena tras procesar
    hoja_nombre:       nombreHoja,
    filas:             filasParseadas,
    estadisticas: {
      total_filas:        filasCrudas.length,
      filas_datos:        filasValidas.length + filasConError.length,
      filas_validas:      filasValidas.length,
      filas_con_error:    filasConError.length,
      filas_ignoradas:    filasIgnoradas.length,
      rubros_detectados:  Array.from(rubrosDetectados).sort(),
    },
    vista_previa:     filasValidas.slice(0, 30),
    errores_criticos: erroresCriticos,
    advertencias,
  };
}

// ------------------------------------------------------------------
// PARSEO DE UNA FILA DE DATOS
// ------------------------------------------------------------------

function parsearFilaDatos(
  fila: unknown[],
  numeroFila: number,
  mapeo: MapeoColumnas,
  rubroActual: string | null,
  minimoActual: string | null,
  condicionActual: string | null
): FilaParseada {

  const errores: string[] = [];

  // Código
  const valCodigo = mapeo.codigo !== null ? fila[mapeo.codigo] : null;
  const codigoOriginal    = valCodigo != null ? String(valCodigo).trim() : null;
  const codigoNormalizado = normalizarCodigo(valCodigo);
  if (!codigoOriginal || !codigoNormalizado) {
    errores.push('Código de artículo vacío o inválido.');
  }

  // Descripción
  const valDesc = mapeo.descripcion !== null ? fila[mapeo.descripcion] : null;
  const descripcion = valDesc != null ? String(valDesc).trim() : null;
  if (!descripcion) errores.push('Descripción vacía.');

  // Color, talle, línea
  const color = textoO(fila, mapeo.color);
  const talle = textoO(fila, mapeo.talle);
  const linea = textoO(fila, mapeo.linea);

  // Precios
  const valUnidad = mapeo.precio_unidad !== null ? fila[mapeo.precio_unidad] : null;
  const precioUnidad = parsearPrecio(valUnidad);
  if (precioUnidad === null && valUnidad != null && String(valUnidad).trim() !== '') {
    errores.push(`Precio unidad inválido: "${valUnidad}"`);
  }

  const valPack   = mapeo.precio_pack   !== null ? fila[mapeo.precio_pack]   : null;
  const valDocena = mapeo.precio_docena !== null ? fila[mapeo.precio_docena] : null;
  const precioPack   = parsearPrecio(valPack);
  const precioDocena = parsearPrecio(valDocena);

  if (precioUnidad === null && precioPack === null && precioDocena === null) {
    errores.push('Sin ningún precio válido (unidad, pack o docena).');
  }

  // Sugerido
  const valSugerido = mapeo.precio_sugerido !== null ? fila[mapeo.precio_sugerido] : null;
  const sugerido    = parsearSugerido(valSugerido);

  const esValida =
    errores.length === 0 &&
    codigoNormalizado !== null &&
    descripcion !== null;

  return {
    fila_numero:          numeroFila,
    tipo:                 'datos',
    codigo_original:      codigoOriginal    ?? '',
    codigo_normalizado:   codigoNormalizado ?? '',
    descripcion:          descripcion       ?? '',
    rubro:                rubroActual       ?? undefined,
    linea:                linea             ?? undefined,
    color:                color             ?? undefined,
    talle:                talle             ?? undefined,
    precio_unidad:        precioUnidad      ?? undefined,
    precio_pack:          precioPack        ?? undefined,
    precio_pack_cantidad: mapeo.precio_pack_cantidad ?? undefined,
    precio_docena:        precioDocena      ?? undefined,
    precio_sugerido:      sugerido?.texto_original  ?? undefined,
    precio_sugerido_num:  sugerido?.valor_numero    ?? undefined,
    minimo_compra:        minimoActual      ?? undefined,
    condicion_pago:       condicionActual   ?? undefined,
    es_valida:            esValida,
    errores,
  };
}

// ------------------------------------------------------------------
// UTILIDADES INTERNAS
// ------------------------------------------------------------------

function textoO(fila: unknown[], idx: number | null): string | null {
  if (idx === null) return null;
  const v = fila[idx];
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

/**
 * Extiende una fila corta hasta cubrir todos los índices del mapeo activo.
 * SheetJS recorta celdas vacías al final de cada fila.
 */
function extenderFila(fila: unknown[], mapeo: MapeoColumnas | null): unknown[] {
  if (!mapeo) return fila;
  const maxIdx = Math.max(
    mapeo.codigo          ?? 0,
    mapeo.descripcion     ?? 0,
    mapeo.color           ?? 0,
    mapeo.talle           ?? 0,
    mapeo.precio_unidad   ?? 0,
    mapeo.precio_pack     ?? 0,
    mapeo.precio_docena   ?? 0,
    mapeo.precio_sugerido ?? 0,
    mapeo.linea           ?? 0
  );
  if (fila.length > maxIdx) return fila;
  const ext = [...fila];
  while (ext.length <= maxIdx) ext.push(null);
  return ext;
}

function errorResult(
  mensaje: string,
  nombreArchivo: string,
  datosLista: FormularioNuevaLista
): ResultadoImportacion {
  return {
    lista_datos:       datosLista,
    archivo_nombre:    nombreArchivo,
    familia_detectada: '',
    hoja_nombre:       '',
    filas:             [],
    estadisticas: {
      total_filas: 0, filas_datos: 0, filas_validas: 0,
      filas_con_error: 0, filas_ignoradas: 0, rubros_detectados: [],
    },
    vista_previa:     [],
    errores_criticos: [mensaje],
    advertencias:     [],
  };
}

// ------------------------------------------------------------------
// RE-EXPORT de inferirDatosArchivo para que los componentes no
// importen directamente desde detector.ts
// ------------------------------------------------------------------
export { inferirDatosArchivo } from './detector';
