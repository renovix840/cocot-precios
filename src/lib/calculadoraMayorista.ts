// src/lib/calculadoraMayorista.ts
// Cálculos de precios derivados desde configuración comercial de BD.
// REGLAS DE FÓRMULA (valores en BD son decimales: 0.30 = 30%):
//   precio_con_iva  = precio_sin_iva  × (1 + iva_porcentaje)
//   costo_neto      = precio_con_iva  × (1 - descuento_costo_porcentaje)
//   precio_venta    = precio_con_iva  × (1 + margen_porcentaje)
//   precio_local_Nx = precio_con_iva  × N   (multiplicador directo)
//   promo_2x1       = precio_local_1_8 × 2
//   promo_3x1       = precio_local_1_8 × 3

import type { ArticuloPrecio, FilaMayorista, ConfiguracionComercial, PreciosCalculados } from '../types';

const r2 = (n: number): number => Math.round(n * 100) / 100;
const r4 = (n: number): number => Math.round(n * 10000) / 10000;

// ------------------------------------------------------------------
// Tipo para simulación temporal (subconjunto de ConfiguracionComercial)
// ------------------------------------------------------------------
export interface ParamsCalculo {
  iva_porcentaje: number;
  descuento_costo_porcentaje: number;
  margen_mayorista_porcentaje: number;
  margen_catalogo_porcentaje: number;
  margen_revendedora_porcentaje: number;
  multiplicador_local_min: number;
  multiplicador_local_max: number;
}

// ------------------------------------------------------------------
// FUNCIÓN PRINCIPAL
// ------------------------------------------------------------------

export function calcularPrecios(
  precioSinIva: number,
  params: ParamsCalculo,
  precioSugeridoOriginal: string | null = null,
  precioEspecialVigente: number | null = null,
): PreciosCalculados {

  const conIva    = r2(precioSinIva * (1 + params.iva_porcentaje));
  const costoNeto = r2(conIva * (1 - params.descuento_costo_porcentaje));

  // Precios de venta: precio_con_iva × (1 + margen)
  const mayorista   = r2(conIva * (1 + params.margen_mayorista_porcentaje));
  const catalogo    = r2(conIva * (1 + params.margen_catalogo_porcentaje));
  const revendedora = r2(conIva * (1 + params.margen_revendedora_porcentaje));

  // Multiplicadores configurables (min/max)
  const localMin = r2(conIva * params.multiplicador_local_min);
  const localMax = r2(conIva * params.multiplicador_local_max);

  // Multiplicadores fijos del Excel (replicar hoja "Consulta Rápida")
  const local_1_5  = r2(conIva * 1.5);
  const local_1_6  = r2(conIva * 1.6);
  const local_1_75 = r2(conIva * 1.75);
  const local_1_8  = r2(conIva * 1.8);

  // Promos (sobre precio ×1.8, igual que el Excel)
  const promo_2x1 = r2(local_1_8 * 2);
  const promo_3x1 = r2(local_1_8 * 3);

  // Precio sugerido Cocot: parsear campo texto
  let sugerido: number | null = null;
  if (precioSugeridoOriginal) {
    const str = precioSugeridoOriginal.replace(',', '.');
    const n = parseFloat(str);
    if (!isNaN(n) && n > 0) sugerido = n;
  }

  // Utilidades sobre costo neto (precio_venta - costo_neto)
  const util_may_neto  = r2(mayorista   - costoNeto);
  const util_cat_neto  = r2(catalogo    - costoNeto);
  const util_rev_neto  = r2(revendedora - costoNeto);

  // Utilidades sobre precio con IVA (precio_venta - precio_con_iva)
  const util_may_iva   = r2(mayorista   - conIva);
  const util_cat_iva   = r2(catalogo    - conIva);
  const util_rev_iva   = r2(revendedora - conIva);

  // Diferencia contra sugerido (sugerido - precio_venta)
  const dif_may_sug    = sugerido != null ? r2(sugerido - mayorista)   : null;
  const dif_cat_sug    = sugerido != null ? r2(sugerido - catalogo)    : null;
  const dif_rev_sug    = sugerido != null ? r2(sugerido - revendedora) : null;

  // Rentabilidad precios locales vs costo neto
  const util_l15_neto  = r2(local_1_5  - costoNeto);
  const util_l16_neto  = r2(local_1_6  - costoNeto);
  const util_l175_neto = r2(local_1_75 - costoNeto);
  const util_l18_neto  = r2(local_1_8  - costoNeto);

  // Rentabilidad precios locales vs precio con IVA
  const util_l15_iva   = r2(local_1_5  - conIva);
  const util_l16_iva   = r2(local_1_6  - conIva);
  const util_l175_iva  = r2(local_1_75 - conIva);
  const util_l18_iva   = r2(local_1_8  - conIva);

  return {
    precio_lista_sin_iva: precioSinIva,
    precio_lista_con_iva: conIva,
    costo_neto:           costoNeto,

    precio_mayorista:     mayorista,
    precio_catalogo:      catalogo,
    precio_revendedora:   revendedora,
    precio_local_min:     localMin,
    precio_local_max:     localMax,

    precio_local_1_5:     local_1_5,
    precio_local_1_6:     local_1_6,
    precio_local_1_75:    local_1_75,
    precio_local_1_8:     local_1_8,

    promo_2x1,
    promo_3x1,

    precio_sugerido:      sugerido,
    precio_especial:      precioEspecialVigente,

    utilidad_mayorista_neto:       util_may_neto,
    utilidad_mayorista_neto_pct:   r4(costoNeto > 0 ? (util_may_neto  / costoNeto) * 100 : 0),
    utilidad_catalogo_neto:        util_cat_neto,
    utilidad_catalogo_neto_pct:    r4(costoNeto > 0 ? (util_cat_neto  / costoNeto) * 100 : 0),
    utilidad_revendedora_neto:     util_rev_neto,
    utilidad_revendedora_neto_pct: r4(costoNeto > 0 ? (util_rev_neto  / costoNeto) * 100 : 0),

    utilidad_mayorista_iva:        util_may_iva,
    utilidad_mayorista_iva_pct:    r4(conIva > 0 ? (util_may_iva  / conIva) * 100 : 0),
    utilidad_catalogo_iva:         util_cat_iva,
    utilidad_catalogo_iva_pct:     r4(conIva > 0 ? (util_cat_iva  / conIva) * 100 : 0),
    utilidad_revendedora_iva:      util_rev_iva,
    utilidad_revendedora_iva_pct:  r4(conIva > 0 ? (util_rev_iva  / conIva) * 100 : 0),

    dif_mayorista_sugerido:    dif_may_sug,
    dif_catalogo_sugerido:     dif_cat_sug,
    dif_revendedora_sugerido:  dif_rev_sug,

    util_local_1_5_neto:      util_l15_neto,
    util_local_1_5_neto_pct:  r4(costoNeto > 0 ? (util_l15_neto  / costoNeto) * 100 : 0),
    util_local_1_6_neto:      util_l16_neto,
    util_local_1_6_neto_pct:  r4(costoNeto > 0 ? (util_l16_neto  / costoNeto) * 100 : 0),
    util_local_1_75_neto:     util_l175_neto,
    util_local_1_75_neto_pct: r4(costoNeto > 0 ? (util_l175_neto / costoNeto) * 100 : 0),
    util_local_1_8_neto:      util_l18_neto,
    util_local_1_8_neto_pct:  r4(costoNeto > 0 ? (util_l18_neto  / costoNeto) * 100 : 0),

    util_local_1_5_iva:       util_l15_iva,
    util_local_1_5_iva_pct:   r4(conIva > 0 ? (util_l15_iva  / conIva) * 100 : 0),
    util_local_1_6_iva:       util_l16_iva,
    util_local_1_6_iva_pct:   r4(conIva > 0 ? (util_l16_iva  / conIva) * 100 : 0),
    util_local_1_75_iva:      util_l175_iva,
    util_local_1_75_iva_pct:  r4(conIva > 0 ? (util_l175_iva / conIva) * 100 : 0),
    util_local_1_8_iva:       util_l18_iva,
    util_local_1_8_iva_pct:   r4(conIva > 0 ? (util_l18_iva  / conIva) * 100 : 0),
  };
}

// ------------------------------------------------------------------
// LISTA MAYORISTA
// ------------------------------------------------------------------

export function generarListaMayorista(
  articulos: ArticuloPrecio[],
  nombreLista: string,
  config: ConfiguracionComercial,
): FilaMayorista[] {
  return articulos
    .filter((a) => a.precio_unidad !== null)
    .map((a) => {
      const calc = calcularPrecios(a.precio_unidad!, config);
      return {
        codigo:               a.codigo_normalizado,
        descripcion:          a.descripcion,
        talles:               a.talle,
        color:                a.color,
        precio_lista_sin_iva: calc.precio_lista_sin_iva,
        precio_lista_con_iva: calc.precio_lista_con_iva,
        costo_neto:           calc.costo_neto,
        precio_mayorista:     calc.precio_mayorista,
        precio_catalogo:      calc.precio_catalogo,
        precio_sugerido:      calc.precio_sugerido ?? 0,
        lista_origen:         nombreLista,
        rubro:                a.rubro,
      };
    });
}

// ------------------------------------------------------------------
// FORMATEO
// ------------------------------------------------------------------

const fmt = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS',
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export const formatearPrecio = (n: number | null | undefined): string =>
  n == null ? '—' : fmt.format(n);

export const formatearPct = (n: number | null | undefined): string =>
  n == null ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;