// =============================================================
// src/lib/importador/parsers.ts
// Parseo de precios y códigos de artículo.
// Sin imports externos — matemática y string pura.
//
// Formatos soportados (detectados en archivos reales de Cocot):
//   Precios:  2619.05 / 30857.159999999996 / 1.675,00 / $1.675,00
//   Sugerido: 5500 / "2x3950" / "2X4190"
//   Códigos:  7 / 420.1 / 11812,3 / 5309.1
// =============================================================

// ------------------------------------------------------------------
// PARSEO DE PRECIO
// ------------------------------------------------------------------

/**
 * Convierte cualquier valor del Excel o PDF a número con 2 decimales.
 * Devuelve null si el valor está vacío o no es parseable como precio.
 */
export function parsearPrecio(valor: unknown): number | null {
  if (valor === null || valor === undefined) return null;

  // Número nativo (caso más común con SheetJS)
  if (typeof valor === 'number') {
    if (!isFinite(valor) || isNaN(valor) || valor < 0) return null;
    return Math.round(valor * 100) / 100;
  }

  let str = String(valor).trim();
  if (str === '' || str === '-') return null;

  // Eliminar símbolo $ y espacios
  str = str.replace(/\$/g, '').trim();

  // Formato argentino con punto de miles: "1.675,00" → "1675.00"
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(str)) {
    str = str.replace(/\./g, '').replace(',', '.');
  }
  // Solo coma decimal: "1675,00" → "1675.00"
  else if (/^\d+(,\d+)$/.test(str)) {
    str = str.replace(',', '.');
  }

  const n = parseFloat(str);
  if (isNaN(n) || !isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

// ------------------------------------------------------------------
// PARSEO DE PRECIO SUGERIDO (puede ser texto especial "2x3950")
// ------------------------------------------------------------------

export interface PrecioSugeridoParseado {
  texto_original: string;
  valor_numero: number | null;    // precio por unidad
  cantidad_pack: number | null;   // si es "2x3950": 2
}

/**
 * Parsea precio_sugerido que puede venir como número o como "NxPRECIO".
 *   "5500"   → { valor: 5500,  cantidad: null }
 *   "2x3950" → { valor: 3950,  cantidad: 2 }
 *   "2X4190" → { valor: 4190,  cantidad: 2 }
 */
export function parsearSugerido(valor: unknown): PrecioSugeridoParseado | null {
  if (valor === null || valor === undefined) return null;

  const str = String(valor).trim();
  if (str === '' || str === '-') return null;

  // Formato pack: "2x3950", "2X4190"
  const matchPack = str.match(/^(\d+)[xX](\d+(?:[.,]\d+)?)$/);
  if (matchPack) {
    const cantidad = parseInt(matchPack[1], 10);
    const precioStr = matchPack[2].replace(',', '.');
    const precio = parseFloat(precioStr);
    return {
      texto_original: str,
      valor_numero:   isNaN(precio) ? null : Math.round(precio * 100) / 100,
      cantidad_pack:  cantidad,
    };
  }

  // Precio normal
  return {
    texto_original: str,
    valor_numero:   parsearPrecio(valor),
    cantidad_pack:  null,
  };
}

// ------------------------------------------------------------------
// NORMALIZACIÓN DE CÓDIGO DE ARTÍCULO
// ------------------------------------------------------------------

/**
 * Normaliza un código para comparación entre listas.
 *
 * Reglas:
 *   1. Convertir a string
 *   2. Trim
 *   3. Coma → punto  (11812,3 → 11812.3)
 *   4. Sin espacios internos
 *   5. NUNCA castear a número (420.1 ≠ 420 ≠ 420.10)
 *
 * Devuelve null si el valor no es un código de artículo válido.
 */
export function normalizarCodigo(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;

  let str: string;

  if (typeof valor === 'number') {
    if (!isFinite(valor) || isNaN(valor)) return null;
    // toString() conserva el decimal significativo: 420.1 → "420.1"
    // Pero puede generar imprecisión de flotante: 420.10000000001
    str = valor.toString();
    // Si hay más de 4 decimales, es imprecisión → redondear a dígitos significativos
    if (/\.\d{5,}/.test(str)) {
      str = parseFloat(parseFloat(str).toPrecision(6)).toString();
    }
  } else {
    str = String(valor);
  }

  str = str.trim();
  if (str === '') return null;

  // Coma → punto
  str = str.replace(',', '.');
  // Sin espacios internos
  str = str.replace(/\s+/g, '');

  // Validar: solo dígitos, opcionalmente con un punto y más dígitos
  if (!/^\d+(\.\d+)?$/.test(str)) return null;

  return str;
}

/**
 * Devuelve true si el valor puede ser un código de artículo válido.
 */
export function esCodigo(valor: unknown): boolean {
  return normalizarCodigo(valor) !== null;
}

// ------------------------------------------------------------------
// PARSEO DE MÍNIMO DE COMPRA
// ------------------------------------------------------------------

/**
 * Extrae mínimo de texto libre: "MINIMO 60 DOC." → "MINIMO 60 DOC"
 */
export function parsearMinimoPedido(texto: string): string | null {
  const upper = texto.trim().toUpperCase();
  if (/M[IÍ]NIMO\s+\d+/.test(upper)) {
    return upper.replace(/\.$/, '').trim();
  }
  return null;
}
