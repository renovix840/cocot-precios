// =============================================================
// src/lib/importador/detector.ts
// Detección de encabezados, rubros intercalados y filas vacías.
// Sin dependencias externas.
// =============================================================

import {
  COLUMN_ALIASES,
  PACK_CANTIDAD_POR_COLUMNA,
  type TipoFila,
  type MapeoColumnas,
} from '../../types/importador';
import { esCodigo, parsearMinimoPedido } from './parsers';

// ------------------------------------------------------------------
// NORMALIZACIÓN DE NOMBRE DE COLUMNA
// ------------------------------------------------------------------

function normCol(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  return String(valor).toLowerCase().trim();
}

// ------------------------------------------------------------------
// DETECTAR MAPEO DE COLUMNAS (encabezado)
// ------------------------------------------------------------------

/**
 * Dado un array de celdas, detecta si es una fila de encabezados y devuelve
 * el mapeo de índice de columna por campo interno.
 *
 * Una fila es encabezado si:
 *   - Al menos una celda matchea una variante de "ART" o "DESCRIPCION"
 *   - Y al menos una celda matchea un campo de precio
 *   - O si matchea ≥ 3 aliases en total
 *
 * Devuelve null si la fila no es un encabezado.
 */
export function detectarMapeoColumnas(fila: unknown[]): MapeoColumnas | null {
  const mapeo: MapeoColumnas = {
    codigo:               null,
    descripcion:          null,
    color:                null,
    talle:                null,
    precio_unidad:        null,
    precio_pack:          null,
    precio_pack_cantidad: null,
    precio_docena:        null,
    precio_sugerido:      null,
    linea:                null,
  };

  let matches = 0;
  let tieneIdentificador = false;  // codigo o descripcion
  let tienePrecio = false;

  for (let i = 0; i < fila.length; i++) {
    const normalizado = normCol(fila[i]);
    if (!normalizado) continue;

    const campo = COLUMN_ALIASES[normalizado];
    if (!campo) continue;

    matches++;

    switch (campo) {
      case 'codigo':
        mapeo.codigo = i;
        tieneIdentificador = true;
        break;
      case 'descripcion':
        mapeo.descripcion = i;
        tieneIdentificador = true;
        break;
      case 'color':
        mapeo.color = i;
        break;
      case 'talle':
        mapeo.talle = i;
        break;
      case 'precio_unidad':
        mapeo.precio_unidad = i;
        tienePrecio = true;
        break;
      case 'precio_pack':
        if (mapeo.precio_pack === null) {
          mapeo.precio_pack = i;
          const cantidad = PACK_CANTIDAD_POR_COLUMNA[normalizado];
          if (cantidad) mapeo.precio_pack_cantidad = cantidad;
          tienePrecio = true;
        }
        break;
      case 'precio_docena':
        mapeo.precio_docena = i;
        tienePrecio = true;
        break;
      case 'precio_sugerido':
        mapeo.precio_sugerido = i;
        break;
      case 'linea':
        mapeo.linea = i;
        break;
    }
  }

  // Criterio: debe tener identificador + precio, o ≥ 3 matches en total
  if ((tieneIdentificador && tienePrecio) || matches >= 3) {
    return mapeo;
  }
  return null;
}

// ------------------------------------------------------------------
// CLASIFICAR TIPO DE FILA
// ------------------------------------------------------------------

/**
 * Determina el tipo de una fila del Excel.
 *
 * Algoritmo:
 *   1. Sin celdas con valor → 'vacia'
 *   2. Una sola celda con texto → 'rubro'
 *   3. Matchea formato de encabezado → 'encabezado'
 *   4. La celda en la columna de código es un código válido → 'datos'
 *   5. Resto → 'rubro' (separador, subtítulo, condición de pago)
 */
export function clasificarFila(
  fila: unknown[],
  mapeoActual: MapeoColumnas | null
): TipoFila {
  const conValor = fila.filter(
    (c) => c !== null && c !== undefined && String(c).trim() !== ''
  );

  if (conValor.length === 0) return 'vacia';

  // Una sola celda → siempre es rubro/título
  if (conValor.length === 1) return 'rubro';

  // ¿Es un encabezado?
  if (detectarMapeoColumnas(fila) !== null) return 'encabezado';

  // ¿Tiene código válido en la posición esperada?
  if (mapeoActual?.codigo !== null && mapeoActual?.codigo !== undefined) {
    if (esCodigo(fila[mapeoActual.codigo])) return 'datos';
  } else {
    // Sin mapeo activo todavía: intentar con la primera celda no vacía
    const primera = conValor[0];
    if (esCodigo(primera)) return 'datos';
  }

  // Cualquier otra cosa es rubro, subtítulo o información contextual
  return 'rubro';
}

// ------------------------------------------------------------------
// EXTRAER MÍNIMO DE COMPRA DE UNA FILA
// ------------------------------------------------------------------

/**
 * Busca en cualquier celda de la fila el patrón "MINIMO N DOC."
 */
export function extraerMinimoDeFila(fila: unknown[]): string | null {
  for (const celda of fila) {
    if (celda === null || celda === undefined) continue;
    const resultado = parsearMinimoPedido(String(celda));
    if (resultado) return resultado;
  }
  return null;
}

// ------------------------------------------------------------------
// INFERIR DATOS DESDE EL NOMBRE DEL ARCHIVO
// ------------------------------------------------------------------

/**
 * Sugiere nombre, tipo y proveedor basándose en el nombre del archivo.
 * Patrones reales: "1-LISTA_DE_PRECIOS_MEDIAS_AL_06-10-25.xlsx"
 */
export function inferirDatosArchivo(nombreArchivo: string): {
  nombre_sugerido: string;
  tipo_sugerido: 'normal' | 'especial' | 'mayorista' | 'oportunidad';
  proveedor: string;
} {
  const upper = nombreArchivo.toUpperCase();

  if (upper.includes('MAYORISTA')) {
    return { nombre_sugerido: nombreArchivo.replace(/\.[^.]+$/, ''), tipo_sugerido: 'mayorista', proveedor: 'Cocot' };
  }
  if (upper.includes('ESPECIAL') || upper.includes('OPORTUNIDAD')) {
    return { nombre_sugerido: nombreArchivo.replace(/\.[^.]+$/, ''), tipo_sugerido: 'especial', proveedor: 'Cocot' };
  }

  // Lista normal — extraer nombre de línea
  const match = nombreArchivo.match(/(?:LISTA_DE_PRECIOS_)?([A-ZÁÉÍÓÚÑ_]+?)_AL/i);
  const linea = match
    ? match[1].replace(/_/g, ' ').trim()
    : nombreArchivo.replace(/\.[^.]+$/, '');

  const proveedor = upper.includes('DUFOUR') ? 'Dufour' : 'Cocot';

  return {
    nombre_sugerido: `Lista ${linea}`,
    tipo_sugerido:   'normal',
    proveedor,
  };
}
