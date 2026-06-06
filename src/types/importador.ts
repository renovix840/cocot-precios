// src/types/importador.ts
// Tipos del pipeline de importación Excel/PDF.
// Solo TypeScript puro — sin imports externos.

import type { ListaTipo } from './index';

// ------------------------------------------------------------------
// MAPEO DE COLUMNAS
// ------------------------------------------------------------------

export const COLUMN_ALIASES: Record<string, string> = {
  'art': 'codigo', 'art.': 'codigo', 'artículo': 'codigo',
  'articulo': 'codigo', 'código': 'codigo', 'codigo': 'codigo',
  'descripcion': 'descripcion', 'descripción': 'descripcion',
  'color': 'color', 'colores': 'color', 'color ': 'color',
  'talle': 'talle', 'talles': 'talle',
  'unidad': 'precio_unidad', 'unidad ': 'precio_unidad', 'unitario': 'precio_unidad',
  'pack': 'precio_pack', 'packs': 'precio_pack', 'packs ': 'precio_pack',
  'pack x 3': 'precio_pack', 'pack x3': 'precio_pack',
  'pack x 2': 'precio_pack', 'packx3': 'precio_pack', 'packx2': 'precio_pack',
  'docena': 'precio_docena',
  'sugerido': 'precio_sugerido',
  'linea': 'linea', 'línea': 'linea',
};

export const PACK_CANTIDAD_POR_COLUMNA: Record<string, number> = {
  'pack x 3': 3, 'pack x3': 3, 'packx3': 3,
  'pack x 2': 2, 'pack x2': 2, 'packx2': 2,
};

export const RUBROS_CONOCIDOS: string[] = [
  'BOXERS', 'ALGODÓN', 'ALGODON', 'BOMBACHAS Y CORSETERIA',
  'BOMBACHAS Y CORSETERÍA', 'CONJUNTOS', 'MEDIAS', 'MEDIAS COCOT INFANTIL',
  'MEDIAS DUFOUR INFANTIL', 'COCOT SOCKS INFANTIL', 'DUFOUR SOCKS INFANTIL',
  'SPORT', 'COCOT SPORT CON COSTURA', 'COCOT SPORT SIN COSTURA',
  'DUFOUR', 'DUFOUR UNDER', 'DUFOUR SOCKS', 'COCOT SOCKS',
  'LINEA INFANTIL', 'LINEA ALGODÓN Y LYCRA LISO ENVIVADO',
  'LINEA ALGODÓN Y LYCRA TOP CONTROL', 'LINEA SEGUNDA PIEL',
  'LINEA CORAZON', 'LINEA MORLEY', 'LINEA ALG-LYCRA C/PUNTILLA',
  'BASICOS', 'ANIMAL BLACK', 'OCEAN',
];

// ------------------------------------------------------------------
// CLASIFICACIÓN DE FILAS
// ------------------------------------------------------------------

export type TipoFila =
  | 'encabezado' | 'rubro' | 'datos' | 'vacia' | 'metadato';

export interface MapeoColumnas {
  codigo: number | null;
  descripcion: number | null;
  color: number | null;
  talle: number | null;
  precio_unidad: number | null;
  precio_pack: number | null;
  precio_pack_cantidad: number | null;
  precio_docena: number | null;
  precio_sugerido: number | null;
  linea: number | null;
}

export interface FilaParseada {
  fila_numero: number;
  tipo: TipoFila;
  codigo_original?: string;
  codigo_normalizado?: string;
  descripcion?: string;
  rubro?: string;
  linea?: string;
  color?: string;
  talle?: string;
  precio_unidad?: number;
  precio_pack?: number;
  precio_pack_cantidad?: number;
  precio_docena?: number;
  precio_sugerido?: string;
  precio_sugerido_num?: number;
  minimo_compra?: string;
  condicion_pago?: string;
  texto_rubro?: string;
  es_valida: boolean;
  errores: string[];
}

// ------------------------------------------------------------------
// FORMULARIO DE NUEVA LISTA — ahora con mes/año en lugar de fecha exacta
// ------------------------------------------------------------------

export interface FormularioNuevaLista {
  proveedor: string;
  nombre: string;
  tipo: ListaTipo;
  fecha_vigencia: string;   // "YYYY-MM-DD" — internamente siempre día 1 del mes
  mes_vigencia: number;     // 1-12 — usado en la UI
  anio_vigencia: number;    // ej. 2025 — usado en la UI
  version_mes: number;      // 1 por defecto; incrementar si hay 2 listas del mismo mes
  observaciones?: string;
  condicion_pago?: string;
  minimo_compra?: string;
  iva_incluido: boolean;
  factor_iva: number;
}

// ------------------------------------------------------------------
// RESULTADO DE PARSEO DE UN ARCHIVO INDIVIDUAL
// ------------------------------------------------------------------

export interface ResultadoImportacion {
  lista_datos: FormularioNuevaLista;
  archivo_nombre: string;
  familia_detectada: string;   // inferida del nombre del archivo (NUEVO)
  hoja_nombre: string;
  filas: FilaParseada[];
  estadisticas: {
    total_filas: number;
    filas_datos: number;
    filas_validas: number;
    filas_con_error: number;
    filas_ignoradas: number;
    rubros_detectados: string[];
  };
  vista_previa: FilaParseada[];
  errores_criticos: string[];
  advertencias: string[];
}

// ------------------------------------------------------------------
// RESULTADO CONSOLIDADO DE MÚLTIPLES ARCHIVOS
// ------------------------------------------------------------------

export interface ResultadoMultiple {
  archivos: ResultadoImportacion[];
  resumen: {
    total_archivos: number;
    total_articulos_validos: number;
    total_articulos_error: number;
    total_ignoradas: number;
    familias: string[];
    codigos_duplicados: string[];   // códigos que aparecen en más de un archivo
    errores_criticos: boolean;      // true si algún archivo tiene error crítico
    articulos_con_error: ArticuloConError[];  // para revisión manual
  };
}

// ------------------------------------------------------------------
// ARTÍCULO PARA INSERTAR EN BD — incluye familia y origen_archivo
// ------------------------------------------------------------------

export interface ArticuloParaInsertar {
  codigo_original: string;
  codigo_normalizado: string;
  descripcion: string;
  rubro: string | null;
  linea: string | null;
  color: string | null;
  talle: string | null;
  precio_unidad: number | null;
  precio_pack: number | null;
  precio_pack_cantidad: number | null;
  precio_docena: number | null;
  precio_sugerido: string | null;
  precio_sugerido_num: number | null;
  minimo_compra: string | null;
  condicion_pago: string | null;
  origen_hoja: string;
  fila_origen: number;
  origen_archivo: string;     // nombre del archivo de origen (NUEVO)
  familia: string;            // familia detectada del archivo (NUEVO)
}

// ------------------------------------------------------------------
// PAYLOAD Y RESPUESTA — sin Edge Function, directo a Supabase
// ------------------------------------------------------------------

export interface PayloadImportarLista {
  lista_datos: FormularioNuevaLista;
  archivo_nombre: string;
  hoja_nombre: string;
  articulos: ArticuloParaInsertar[];
}

export interface RespuestaImportarLista {
  ok: boolean;
  lista_id?: string;
  articulos_insertados?: number;
  listas_marcadas_historicas?: number;
  pendientes_guardados?: number;
  log_id?: string;
  error?: string;
}

// ------------------------------------------------------------------
// ARTÍCULOS CON ERROR — para revisión y corrección manual
// ------------------------------------------------------------------

export interface ArticuloConError {
  fila_original:       number;
  archivo_origen:      string;
  familia:             string;
  codigo_detectado:    string;
  descripcion_detectada: string;
  precio_detectado:    string;
  motivo_error:        string;
  // Campos editables por el admin para corrección manual
  codigo_corregido?:   string;
  descripcion_corregida?: string;
  precio_unidad_corregido?: number;
  precio_docena_corregido?: number;
  aprobado_manualmente: boolean;
}
