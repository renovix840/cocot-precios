// src/components/VtaMayorista.tsx
// Replica la hoja "Vta. Mayorista" del Excel: lista vigente + márgenes calculados.
import React from 'react';
import { useVtaMayorista } from '../hooks/useVtaMayorista';
import { formatearPrecio } from '../lib/calculadoraMayorista';
import { exportarListaMayorista } from '../utils/exportarExcel';

export function VtaMayorista() {
  const {
    listas, listaId, setListaId,
    filas, config,
    rubrosDisponibles, filtroRubro, setFiltroRubro,
    cargando, error,
  } = useVtaMayorista();

  const lista = listas.find((l) => l.id === listaId);

  const handleExportar = () => {
    if (!lista) return;
    exportarListaMayorista(filas, lista.nombre);
  };

  if (!config) return (
    <div style={s.wrap}>
      <div style={s.warnBox}>⚠️ No hay configuración comercial activa. Configurá los márgenes primero.</div>
    </div>
  );

  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Lista de Venta Mayorista</h2>

      {/* Selectores */}
      <div style={s.toolbar}>
        <div style={s.selectGrupo}>
          <label style={s.label}>Lista de precios</label>
          <select style={s.select} value={listaId} onChange={(e) => setListaId(e.target.value)}>
            {listas.map((l) => (
              <option key={l.id} value={l.id}>{l.nombre} ({l.fecha_vigencia})</option>
            ))}
          </select>
        </div>

        <div style={s.selectGrupo}>
          <label style={s.label}>Rubro</label>
          <select style={s.select} value={filtroRubro} onChange={(e) => setFiltroRubro(e.target.value)}>
            <option value="">Todos</option>
            {rubrosDisponibles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>

        <button style={s.btnExportar} onClick={handleExportar} disabled={filas.length === 0}>
          📥 Exportar Excel ({filas.length})
        </button>
      </div>

      {/* Info config activa */}
      <div style={s.configInfo}>
        Config: <strong>{config.nombre}</strong> ·
        IVA {(config.iva_porcentaje*100).toFixed(0)}% ·
        Desc. {(config.descuento_costo_porcentaje*100).toFixed(0)}% ·
        May. {(config.margen_mayorista_porcentaje*100).toFixed(1)}% ·
        Cat. {(config.margen_catalogo_porcentaje*100).toFixed(1)}%
      </div>

      {error   && <div style={s.errorBox}>{error}</div>}
      {cargando && <div style={s.center}>Calculando precios...</div>}

      {/* Tabla */}
      {!cargando && filas.length > 0 && (
        <div style={s.tableWrap}>
          <table style={s.tabla}>
            <thead>
              <tr>
                {['Código','Descripción','Rubro','Color','Talles',
                  'Lista s/IVA','Lista c/IVA','Costo Neto',
                  'Mayorista','Catálogo','Sugerido'].map((h) => (
                  <th key={h} style={s.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={i} style={s.tr}>
                  <td style={{ ...s.td, fontFamily: 'monospace', fontSize: '12px' }}>{f.codigo}</td>
                  <td style={s.td}>{f.descripcion}</td>
                  <td style={{ ...s.td, fontSize: '11px', color: '#777' }}>{f.rubro ?? '—'}</td>
                  <td style={{ ...s.td, fontSize: '11px', color: '#777' }}>{f.color ?? '—'}</td>
                  <td style={{ ...s.td, fontSize: '11px', color: '#777' }}>{f.talles ?? '—'}</td>
                  <td style={{ ...s.td, ...s.numTd }}>{formatearPrecio(f.precio_lista_sin_iva)}</td>
                  <td style={{ ...s.td, ...s.numTd }}>{formatearPrecio(f.precio_lista_con_iva)}</td>
                  <td style={{ ...s.td, ...s.numTd, color: '#e67e22' }}>{formatearPrecio(f.costo_neto)}</td>
                  <td style={{ ...s.td, ...s.numTd, color: '#1E6FD9', fontWeight: 600 }}>{formatearPrecio(f.precio_mayorista)}</td>
                  <td style={{ ...s.td, ...s.numTd, color: '#6a1b9a', fontWeight: 600 }}>{formatearPrecio(f.precio_catalogo)}</td>
                  <td style={{ ...s.td, ...s.numTd, color: '#27ae60' }}>
                    {f.precio_sugerido > 0 ? formatearPrecio(f.precio_sugerido) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!cargando && filas.length === 0 && listaId && (
        <div style={s.center}>No hay artículos en esta lista.</div>
      )}
    </div>
  );
}

const s = {
  wrap:        { padding: '24px', maxWidth: '1300px', margin: '0 auto' } as React.CSSProperties,
  titulo:      { fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: '#1a1a2e' } as React.CSSProperties,
  warnBox:     { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: '6px', padding: '12px 16px', color: '#856404', fontSize: '13px' } as React.CSSProperties,
  errorBox:    { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px', color: '#c0392b', fontSize: '13px', marginBottom: '12px' } as React.CSSProperties,
  center:      { padding: '32px', textAlign: 'center' as const, color: '#555' } as React.CSSProperties,
  toolbar:     { display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' as const, marginBottom: '12px' },
  selectGrupo: { display: 'flex', flexDirection: 'column' as const, gap: '4px', flex: 1, minWidth: '200px' },
  label:       { fontSize: '12px', fontWeight: 600, color: '#555' } as React.CSSProperties,
  select:      { padding: '8px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  btnExportar: { padding: '8px 16px', background: '#3DAA4F', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, alignSelf: 'flex-end' } as React.CSSProperties,
  configInfo:  { fontSize: '12px', color: '#555', background: '#f8f8f8', padding: '8px 12px', borderRadius: '6px', marginBottom: '12px' } as React.CSSProperties,
  tableWrap:   { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:       { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  th:          { background: '#f5f5f5', padding: '8px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:          { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  td:          { padding: '7px 10px', color: '#333', verticalAlign: 'middle' as const },
  numTd:       { textAlign: 'right' as const, fontFamily: 'monospace' },
};
