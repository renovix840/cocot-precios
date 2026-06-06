// src/components/ComparativoListas.tsx
import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useComparativo, type FiltroComparativo } from '../hooks/useComparativo';
import { exportarComparativo } from '../utils/exportarExcel';
import type { FilaComparativo } from '../types';

const FILTROS: Array<{ value: FiltroComparativo; label: string }> = [
  { value: 'todos',      label: 'Todos'      },
  { value: 'aumentos',   label: '↑ Aumentos' },
  { value: 'bajas',      label: '↓ Bajas'    },
  { value: 'nuevos',     label: '✦ Nuevos'   },
  { value: 'eliminados', label: '✕ Eliminados'},
];

function claseFila(f: FilaComparativo): React.CSSProperties {
  if (f.es_nuevo)        return { background: '#f0fff0' };
  if (f.fue_eliminado)   return { background: '#fff5f5' };
  if ((f.porcentaje_aumento ?? 0) > 0) return { background: '#fffdf0' };
  return {};
}

function PctCell({ pct }: { pct: number | null }) {
  if (pct === null) return <td style={s.td}>—</td>;
  const color = pct > 0 ? '#c0392b' : pct < 0 ? '#27ae60' : '#888';
  return (
    <td style={{ ...s.td, ...s.numTd, color, fontWeight: 600 }}>
      {pct > 0 ? '+' : ''}{pct.toFixed(2)}%
    </td>
  );
}

function PrecioCell({ precio }: { precio: number | null }) {
  if (precio === null) return <td style={{ ...s.td, ...s.numTd, color: '#bbb' }}>—</td>;
  return (
    <td style={{ ...s.td, ...s.numTd }}>
      ${precio.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
    </td>
  );
}

export function ComparativoListas() {
  const {
    listas, resultado, filasFiltradas, rubrosDisponibles,
    cargando, cargandoListas, error,
    filtro, setFiltro,
    filtroPorRubro, setFiltroPorRubro,
    idA, setIdA, idB, setIdB,
    cargarListas, comparar,
  } = useComparativo();

  const [params] = useSearchParams();

  // Pre-seleccionar lista si viene desde historial
  useEffect(() => {
    cargarListas();
  }, [cargarListas]);

  useEffect(() => {
    const listaAParam = params.get('listaA');
    if (listaAParam) setIdA(listaAParam);
  }, [params, setIdA]);

  const handleExportar = () => {
    if (!resultado) return;
    exportarComparativo(
      filasFiltradas,
      resultado.lista_anterior.nombre,
      resultado.lista_actual.nombre
    );
  };

  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Comparativo de Listas</h2>

      {/* Selectores */}
      <div style={s.selectoresRow}>
        <div style={s.selectGrupo}>
          <label style={s.label}>Lista anterior (base)</label>
          <select style={s.select} value={idA} onChange={(e) => setIdA(e.target.value)} disabled={cargandoListas}>
            <option value="">— Seleccionar —</option>
            {listas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre} ({l.fecha_vigencia}) [{l.estado}]
              </option>
            ))}
          </select>
        </div>

        <div style={s.vs}>VS</div>

        <div style={s.selectGrupo}>
          <label style={s.label}>Lista actual (nueva)</label>
          <select style={s.select} value={idB} onChange={(e) => setIdB(e.target.value)} disabled={cargandoListas}>
            <option value="">— Seleccionar —</option>
            {listas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre} ({l.fecha_vigencia}) [{l.estado}]
              </option>
            ))}
          </select>
        </div>

        <button
          style={!idA || !idB || idA === idB ? s.btnDis : s.btnPrimary}
          disabled={!idA || !idB || idA === idB || cargando}
          onClick={comparar}
        >
          {cargando ? 'Comparando...' : '📊 Comparar'}
        </button>
      </div>

      {error && <div style={s.errorBox}>{error}</div>}

      {/* Resultado */}
      {resultado && (
        <>
          {/* Resumen */}
          <div style={s.resumenRow}>
            <ResCard label="Total artículos"  value={resultado.resumen.total}       />
            <ResCard label="✦ Nuevos"          value={resultado.resumen.nuevos}       color="#27ae60" />
            <ResCard label="✕ Eliminados"      value={resultado.resumen.eliminados}   color="#e74c3c" />
            <ResCard label="↑ Con aumento"     value={resultado.resumen.con_aumento}  color="#e67e22" />
            <ResCard label="↓ Con baja"        value={resultado.resumen.con_baja}     color="#2980b9" />
            {resultado.resumen.porcentaje_promedio !== null && (
              <ResCard
                label="Aumento promedio"
                value={`${resultado.resumen.porcentaje_promedio > 0 ? '+' : ''}${resultado.resumen.porcentaje_promedio}%`}
                color={resultado.resumen.porcentaje_promedio > 0 ? '#c0392b' : '#27ae60'}
              />
            )}
          </div>

          {/* Filtros de filas */}
          <div style={s.filtrosRow}>
            {FILTROS.map((f) => (
              <button
                key={f.value}
                style={{ ...s.btnFiltro, ...(filtro === f.value ? s.btnFiltroActive : {}) }}
                onClick={() => setFiltro(f.value)}
              >
                {f.label}
              </button>
            ))}

            <select
              style={s.selectFiltro}
              value={filtroPorRubro}
              onChange={(e) => setFiltroPorRubro(e.target.value)}
            >
              <option value="">Todos los rubros</option>
              {rubrosDisponibles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>

            <button style={s.btnExportar} onClick={handleExportar}>
              📥 Exportar Excel ({filasFiltradas.length})
            </button>
          </div>

          {/* Tabla */}
          <div style={s.tableWrap}>
            <table style={s.tabla}>
              <thead>
                <tr>
                  {['Código', 'Descripción', 'Rubro', 'Color/Talle', 'Precio Ant.', 'Precio Act.', 'Dif. $', '% Cambio', 'Estado'].map((h) => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filasFiltradas.length === 0 ? (
                  <tr><td colSpan={9} style={{ textAlign: 'center', padding: '24px', color: '#999' }}>Sin resultados para este filtro.</td></tr>
                ) : filasFiltradas.map((f, i) => (
                  <tr key={i} style={{ ...s.trBase, ...claseFila(f) }}>
                    <td style={{ ...s.td, fontFamily: 'monospace', fontSize: '12px' }}>
                      {f.codigo_normalizado}
                    </td>
                    <td style={s.td}>
                      <div>{f.descripcion_actual ?? f.descripcion_anterior}</div>
                      {f.descripcion_cambio && (
                        <div style={{ fontSize: '11px', color: '#e67e22' }}>
                          Anterior: {f.descripcion_anterior}
                        </div>
                      )}
                    </td>
                    <td style={{ ...s.td, color: '#777', fontSize: '12px' }}>{f.rubro ?? '—'}</td>
                    <td style={{ ...s.td, color: '#777', fontSize: '12px' }}>
                      {[f.color, f.talle].filter(Boolean).join(' / ') || '—'}
                    </td>
                    <PrecioCell precio={f.precio_unidad_anterior} />
                    <PrecioCell precio={f.precio_unidad_actual}   />
                    <PrecioCell precio={f.diferencia_pesos}       />
                    <PctCell    pct={f.porcentaje_aumento}        />
                    <td style={s.td}>
                      {f.es_nuevo        && <span style={s.tagNuevo}>NUEVO</span>}
                      {f.fue_eliminado   && <span style={s.tagElim}>ELIMINADO</span>}
                      {f.descripcion_cambio && !f.es_nuevo && !f.fue_eliminado && (
                        <span style={s.tagDesc}>DESC. CAMBIÓ</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function ResCard({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div style={s.resCard}>
      <div style={{ fontSize: '20px', fontWeight: 700, color: color ?? '#333' }}>{value}</div>
      <div style={{ fontSize: '11px', color: '#666' }}>{label}</div>
    </div>
  );
}

const s = {
  wrap:           { padding: '24px', maxWidth: '1200px', margin: '0 auto' } as React.CSSProperties,
  titulo:         { fontSize: '20px', fontWeight: 600, marginBottom: '20px', color: '#1a1a2e' } as React.CSSProperties,
  selectoresRow:  { display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' as const, marginBottom: '20px' },
  selectGrupo:    { flex: 1, minWidth: '240px' } as React.CSSProperties,
  label:          { display: 'block', fontSize: '12px', fontWeight: 600, color: '#555', marginBottom: '4px' } as React.CSSProperties,
  select:         { width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  selectFiltro:   { padding: '6px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '12px', background: '#fff' } as React.CSSProperties,
  vs:             { fontWeight: 700, color: '#aaa', fontSize: '18px', paddingBottom: '4px' } as React.CSSProperties,
  btnPrimary:     { padding: '9px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'pointer', fontWeight: 600, alignSelf: 'flex-end' } as React.CSSProperties,
  btnDis:         { padding: '9px 20px', background: '#ccc', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'not-allowed', alignSelf: 'flex-end' } as React.CSSProperties,
  errorBox:       { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '12px', marginBottom: '16px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  resumenRow:     { display: 'flex', gap: '10px', flexWrap: 'wrap' as const, marginBottom: '16px' },
  resCard:        { background: '#f8f8f8', border: '1px solid #e8e8e8', borderRadius: '8px', padding: '12px 16px', textAlign: 'center' as const, minWidth: '100px' },
  filtrosRow:     { display: 'flex', gap: '8px', flexWrap: 'wrap' as const, alignItems: 'center', marginBottom: '12px' },
  btnFiltro:      { padding: '5px 12px', border: '1px solid #ccc', borderRadius: '15px', background: '#fff', cursor: 'pointer', fontSize: '12px' } as React.CSSProperties,
  btnFiltroActive:{ background: '#1E6FD9', color: '#fff', border: '1px solid #1E6FD9' } as React.CSSProperties,
  btnExportar:    { padding: '5px 14px', background: '#3DAA4F', color: '#fff', border: 'none', borderRadius: '15px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, marginLeft: 'auto' } as React.CSSProperties,
  tableWrap:      { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:          { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  th:             { background: '#f5f5f5', padding: '8px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  trBase:         { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  td:             { padding: '8px 10px', color: '#333', verticalAlign: 'top' as const },
  numTd:          { textAlign: 'right' as const, fontFamily: 'monospace' } as React.CSSProperties,
  tagNuevo:       { display: 'inline-block', padding: '1px 6px', borderRadius: '3px', fontSize: '10px', fontWeight: 700, background: '#e8f5e9', color: '#2e7d32' } as React.CSSProperties,
  tagElim:        { display: 'inline-block', padding: '1px 6px', borderRadius: '3px', fontSize: '10px', fontWeight: 700, background: '#fce4ec', color: '#b71c1c' } as React.CSSProperties,
  tagDesc:        { display: 'inline-block', padding: '1px 6px', borderRadius: '3px', fontSize: '10px', fontWeight: 700, background: '#fff3e0', color: '#e65100' } as React.CSSProperties,
};
