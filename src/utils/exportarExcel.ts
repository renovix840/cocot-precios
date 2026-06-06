// src/utils/exportarExcel.ts
// Exportación a Excel usando SheetJS (ya instalado como "xlsx").
// Sin dependencias nuevas.

import * as XLSX from 'xlsx';
import type { FilaComparativo, FilaMayorista } from '../types';

// ------------------------------------------------------------------
// EXPORTAR COMPARATIVO
// ------------------------------------------------------------------

export function exportarComparativo(
  filas: FilaComparativo[],
  nombreListaA: string,
  nombreListaB: string
): void {
  const datos = filas.map((f) => ({
    Código:          f.codigo_normalizado,
    Descripción:     f.descripcion_actual ?? f.descripcion_anterior ?? '',
    Rubro:           f.rubro ?? '',
    'Precio Ant. $': f.precio_unidad_anterior ?? '',
    'Precio Act. $': f.precio_unidad_actual ?? '',
    'Diferencia $':  f.diferencia_pesos ?? '',
    '% Aumento':     f.porcentaje_aumento != null ? `${f.porcentaje_aumento}%` : '',
    Estado:
      f.es_nuevo        ? 'NUEVO'
      : f.fue_eliminado ? 'ELIMINADO'
      : f.descripcion_cambio ? 'DESC. CAMBIÓ'
      : '',
  }));

  const ws   = XLSX.utils.json_to_sheet(datos);
  const wb   = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Comparativo');

  // Ancho de columnas
  ws['!cols'] = [
    { wch: 12 }, { wch: 40 }, { wch: 20 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 14 },
  ];

  const fecha = new Date().toISOString().slice(0, 10);
  const nombreA = nombreListaA.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20);
  const nombreB = nombreListaB.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20);
  XLSX.writeFile(wb, `Comparativo_${nombreA}_vs_${nombreB}_${fecha}.xlsx`);
}

// ------------------------------------------------------------------
// EXPORTAR LISTA MAYORISTA
// ------------------------------------------------------------------

export function exportarListaMayorista(
  filas: FilaMayorista[],
  nombreLista: string
): void {
  const datos = filas.map((f) => ({
    Código:            f.codigo,
    Descripción:       f.descripcion,
    Talles:            f.talles ?? '',
    Color:             f.color  ?? '',
    Rubro:             f.rubro  ?? '',
    'Lista s/IVA':     f.precio_lista_sin_iva,
    'Lista c/IVA':     f.precio_lista_con_iva,
    'Costo Neto':      f.costo_neto,
    'Precio Mayorista':f.precio_mayorista,
    'Precio Catálogo': f.precio_catalogo,
    'Precio Sugerido': f.precio_sugerido,
  }));

  const ws = XLSX.utils.json_to_sheet(datos);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Lista Mayorista');

  ws['!cols'] = [
    { wch: 12 }, { wch: 40 }, { wch: 16 }, { wch: 16 }, { wch: 20 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
  ];

  const fecha   = new Date().toISOString().slice(0, 10);
  const nombre  = nombreLista.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30);
  XLSX.writeFile(wb, `ListaMayorista_${nombre}_${fecha}.xlsx`);
}
