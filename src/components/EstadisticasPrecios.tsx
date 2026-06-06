// src/components/EstadisticasPrecios.tsx
// Tabla de evolución histórica de precio para un artículo por código.
import React from 'react';
import { useEstadisticasPrecios } from '../hooks/useEstadisticasPrecios';

const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

export function EstadisticasPrecios() {
  const {
    codigo, setCodigo,
    descripcion, evolucion, resumen,
    cargando, error, buscar, formatearPrecio,
  } = useEstadisticasPrecios();

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') buscar();
  };

  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Estadísticas — Evolución de Precios</h2>

      {/* Buscador */}
      <div style={s.barra}>
        <input
          style={s.input}
          placeholder="Ingresá el código del artículo (ej: 7, 220, 5600.3)..."
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button style={s.btnBuscar} onClick={buscar} disabled={cargando || !codigo.trim()}>
          {cargando ? 'Buscando...' : '📊 Ver evolución'}
        </button>
      </div>

      {error && <div style={s.errorBox}>{error}</div>}

      {/* Resultado */}
      {evolucion.length > 0 && (
        <>
          {/* Encabezado */}
          <div style={s.articuloHeader}>
            <span style={s.articuloCod}>{codigo.trim()}</span>
            <span style={s.articuloDesc}>{descripcion}</span>
            <span style={s.articuloCount}>{evolucion.length} lista(s)</span>
          </div>

          {/* Resumen */}
          {resumen && (
            <div style={s.resumenRow}>
              <ResCard label="Precio inicial" valor={formatearPrecio(evolucion[0].precio_unidad)} />
              <ResCard label="Precio actual"  valor={formatearPrecio(evolucion[evolucion.length - 1].precio_unidad)} />
              <ResCard label="Mínimo histórico" valor={formatearPrecio(resumen.precio_min)} />
              <ResCard label="Máximo histórico" valor={formatearPrecio(resumen.precio_max)} />
              <ResCard
                label="Variación total $"
                valor={formatearPrecio(resumen.variacion_total)}
                color={resumen.variacion_total > 0 ? '#e74c3c' : '#27ae60'}
              />
              {resumen.variacion_pct != null && (
                <ResCard
                  label="Variación total %"
                  valor={`${resumen.variacion_pct >= 0 ? '+' : ''}${resumen.variacion_pct.toFixed(2)}%`}
                  color={resumen.variacion_pct > 0 ? '#e74c3c' : '#27ae60'}
                />
              )}
            </div>
          )}

          {/* Tabla de evolución */}
          <div style={s.tableWrap}>
            <table style={s.tabla}>
              <thead>
                <tr>
                  <th style={s.th}>Lista</th>
                  <th style={s.th}>Mes / Año</th>
                  <th style={s.th}>Ver.</th>
                  <th style={s.th}>Estado</th>
                  <th style={{ ...s.th, textAlign: 'right' }}>Precio Unidad</th>
                  <th style={{ ...s.th, textAlign: 'right' }}>Precio Docena</th>
                  <th style={{ ...s.th, textAlign: 'right' }}>Dif. $</th>
                  <th style={{ ...s.th, textAlign: 'right' }}>Dif. %</th>
                </tr>
              </thead>
              <tbody>
                {evolucion.map((p, i) => (
                  <tr key={p.lista_id} style={{ ...s.tr, ...(p.es_vigente ? s.trVigente : {}) }}>
                    <td style={s.td}>
                      {p.lista_nombre}
                      {p.es_vigente && <span style={s.badgeVigente}>actual</span>}
                    </td>
                    <td style={s.td}>
                      {p.mes_vigencia && p.anio_vigencia
                        ? `${MESES[p.mes_vigencia - 1]} ${p.anio_vigencia}`
                        : p.fecha_vigencia}
                    </td>
                    <td style={{ ...s.td, textAlign: 'center' as const, color: '#888' }}>v{p.version_mes}</td>
                    <td style={s.td}>
                      <span style={{
                        padding: '1px 6px', borderRadius: '8px', fontSize: '10px', fontWeight: 600,
                        background: p.estado === 'vigente' ? '#e8f5e9' : '#fff8e1',
                        color:      p.estado === 'vigente' ? '#2e7d32' : '#f57f17',
                      }}>
                        {p.estado}
                      </span>
                    </td>
                    <td style={{ ...s.td, textAlign: 'right', fontFamily: 'monospace', fontWeight: i === evolucion.length - 1 ? 700 : 400 }}>
                      {formatearPrecio(p.precio_unidad)}
                    </td>
                    <td style={{ ...s.td, textAlign: 'right', fontFamily: 'monospace', color: '#777' }}>
                      {formatearPrecio(p.precio_docena)}
                    </td>
                    <td style={{
                      ...s.td, textAlign: 'right', fontFamily: 'monospace',
                      color: p.diferencia_pesos == null ? '#ccc'
                           : p.diferencia_pesos > 0    ? '#e74c3c'
                           : p.diferencia_pesos < 0    ? '#27ae60' : '#888',
                      fontWeight: p.diferencia_pesos != null ? 600 : 400,
                    }}>
                      {p.diferencia_pesos == null ? '—'
                       : p.diferencia_pesos > 0 ? `+${formatearPrecio(p.diferencia_pesos)}`
                       : formatearPrecio(p.diferencia_pesos)}
                    </td>
                    <td style={{
                      ...s.td, textAlign: 'right', fontFamily: 'monospace',
                      color: p.diferencia_pct == null ? '#ccc'
                           : p.diferencia_pct > 0    ? '#e74c3c'
                           : p.diferencia_pct < 0    ? '#27ae60' : '#888',
                      fontWeight: p.diferencia_pct != null ? 600 : 400,
                    }}>
                      {p.diferencia_pct == null ? '—'
                       : `${p.diferencia_pct >= 0 ? '+' : ''}${p.diferencia_pct.toFixed(2)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Barra visual de evolución (simple) */}
          {evolucion.filter(p => p.precio_unidad != null).length >= 2 && (
            <div style={s.barChart}>
              <div style={s.barChartTit}>Evolución del precio unitario</div>
              <BarraEvolucion puntos={evolucion} />
            </div>
          )}
        </>
      )}

      {!cargando && evolucion.length === 0 && !error && (
        <div style={s.hint}>
          Ingresá un código de artículo para ver cómo evolucionó su precio a lo largo de las listas cargadas.
        </div>
      )}
    </div>
  );
}

// Barra simple de evolución proporcional
function BarraEvolucion({ puntos }: { puntos: ReturnType<typeof useEstadisticasPrecios>['evolucion'] }) {
  const conPrecio = puntos.filter(p => p.precio_unidad != null);
  if (conPrecio.length < 2) return null;

  const precios  = conPrecio.map(p => p.precio_unidad as number);
  const maxPrecio = Math.max(...precios);

  return (
    <div style={{ display: 'flex', gap: '4px', alignItems: 'flex-end', height: '80px', padding: '0 4px' }}>
      {conPrecio.map((p, i) => {
        const altura = Math.round(((p.precio_unidad as number) / maxPrecio) * 70);
        const esUltimo = i === conPrecio.length - 1;
        return (
          <div key={p.lista_id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
            <div style={{
              width: '100%', height: `${altura}px`, minHeight: '4px',
              background: p.es_vigente ? '#1E6FD9' : '#90caf9',
              borderRadius: '3px 3px 0 0',
              border: esUltimo ? '2px solid #1E6FD9' : 'none',
            }} title={`${p.lista_nombre}: ${p.precio_unidad}`} />
            <div style={{ fontSize: '9px', color: '#888', textAlign: 'center', overflow: 'hidden', maxWidth: '40px', whiteSpace: 'nowrap' }}>
              {p.mes_vigencia ? `${p.mes_vigencia}/${String(p.anio_vigencia).slice(-2)}` : p.fecha_vigencia.slice(0, 7)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ResCard({ label, valor, color }: { label: string; valor: string; color?: string }) {
  return (
    <div style={s.resCard}>
      <div style={{ fontSize: '11px', color: '#888', marginBottom: '3px' }}>{label}</div>
      <div style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'monospace', color: color ?? '#1a1a2e' }}>{valor}</div>
    </div>
  );
}

const s = {
  wrap:         { padding: '24px', maxWidth: '1100px', margin: '0 auto' } as React.CSSProperties,
  titulo:       { fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: '#1a1a2e' } as React.CSSProperties,
  barra:        { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '16px' } as React.CSSProperties,
  input:        { flex: 1, padding: '10px 14px', border: '2px solid #1E6FD9', borderRadius: '7px', fontSize: '15px' } as React.CSSProperties,
  btnBuscar:    { padding: '10px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '14px', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' as const },
  errorBox:     { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  hint:         { color: '#888', fontSize: '14px', padding: '20px 0' } as React.CSSProperties,
  articuloHeader:{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px', padding: '10px 16px', background: '#1a1a2e', borderRadius: '8px' } as React.CSSProperties,
  articuloCod:  { fontFamily: 'monospace', background: '#1E6FD9', color: '#fff', padding: '2px 10px', borderRadius: '6px', fontSize: '14px', fontWeight: 700 } as React.CSSProperties,
  articuloDesc: { color: '#fff', fontWeight: 500, fontSize: '14px', flex: 1 } as React.CSSProperties,
  articuloCount:{ color: '#8888aa', fontSize: '12px' } as React.CSSProperties,
  resumenRow:   { display: 'flex', gap: '10px', flexWrap: 'wrap' as const, marginBottom: '16px' },
  resCard:      { background: '#f8f8f8', border: '1px solid #e8e8e8', borderRadius: '8px', padding: '10px 16px', minWidth: '130px' } as React.CSSProperties,
  tableWrap:    { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px', marginBottom: '16px' },
  tabla:        { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px' },
  th:           { background: '#f5f5f5', padding: '8px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:           { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  trVigente:    { background: '#f0f7ff' } as React.CSSProperties,
  td:           { padding: '8px 12px', color: '#333', verticalAlign: 'middle' as const },
  badgeVigente: { marginLeft: '6px', fontSize: '9px', background: '#1E6FD9', color: '#fff', padding: '1px 5px', borderRadius: '8px', fontWeight: 700 } as React.CSSProperties,
  barChart:     { background: '#f8f8f8', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '14px 16px' } as React.CSSProperties,
  barChartTit:  { fontSize: '11px', fontWeight: 600, color: '#666', marginBottom: '10px', textTransform: 'uppercase' as const, letterSpacing: '0.05em' } as React.CSSProperties,
};
