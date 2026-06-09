// src/components/ConsultaRapida.tsx
// Diseño final: tabla compacta + panel de 4 cuadros debajo.
import React from 'react';
import { useConsultaRapida } from '../hooks/useConsultaRapida';
import { useAuth } from '../contexts/AuthContext';
import { formatearPrecio, formatearPct } from '../lib/calculadoraMayorista';
import type { PrecioVigente, PreciosCalculados } from '../types';
import type { ParamsCalculo } from '../lib/calculadoraMayorista';

// ------------------------------------------------------------------
// Highlight parcial en descripción
// ------------------------------------------------------------------
function Hl({ texto, query }: { texto: string; query: string }) {
  if (!query.trim() || /^\d+([.,]\d+)?$/.test(query.trim())) return <>{texto}</>;
  const re = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return <>
    {texto.split(re).map((p, i) =>
      re.test(p)
        ? <mark key={i} style={{ background: '#ffe082', borderRadius: '2px', padding: '0 1px' }}>{p}</mark>
        : <span key={i}>{p}</span>
    )}
  </>;
}

// ------------------------------------------------------------------
// Tabla de resultados
// ------------------------------------------------------------------
function TablaResultados({ resultados, query, activaId, exactosIds, onSeleccionar }: {
  resultados: PrecioVigente[];
  query: string;
  activaId: string | undefined;
  exactosIds: Set<string>;
  onSeleccionar: (item: PrecioVigente) => void;
}) {
  return (
    <div style={t.wrap}>
      <table style={t.tabla}>
        <thead>
          <tr>
            <th style={t.th}>Código</th>
            <th style={t.th}>Descripción</th>
            <th style={t.th}>Rubro / Familia</th>
            <th style={t.th}>Color</th>
            <th style={t.th}>Talle</th>
            <th style={t.th}>Lista / Vigencia</th>
            <th style={{ ...t.th, textAlign: 'right' }}>Lista s/IVA</th>
          </tr>
        </thead>
        <tbody>
          {resultados.map((item) => {
            const esActiva    = item.id === activaId;
            const esExacta    = exactosIds.has(item.id);
            const esHistorico = !!item.es_historico;
            return (
              <tr
                key={item.id}
                style={{
                  ...t.tr,
                  ...(esActiva    ? t.trActiva   : {}),
                  ...(esExacta && !esHistorico ? t.trExacta : {}),
                  ...(esHistorico ? t.trHistorico : {}),
                  cursor: 'pointer',
                }}
                onClick={() => onSeleccionar(item)}
              >
                <td style={t.td}>
                  <code style={t.cod}>{item.codigo_original}</code>
                  {esExacta    && !esHistorico && <span style={t.tagExacto}>exacto</span>}
                  {esHistorico && <span style={t.tagHistorico}>no vigente</span>}
                </td>
                <td style={t.td}>
                  <Hl texto={item.descripcion} query={query} />
                  {item.tiene_precio_especial && <span style={t.tagEsp}>⭐</span>}
                </td>
                <td style={{ ...t.td, ...t.dim }}>{item.rubro ?? '—'}</td>
                <td style={{ ...t.td, ...t.dim }}>{item.color ?? '—'}</td>
                <td style={{ ...t.td, ...t.dim }}>{item.talle ?? '—'}</td>
                <td style={t.td}>
                  <div style={{ fontSize: '12px', fontWeight: 500, color: esHistorico ? '#999' : '#333' }}>
                    {item.lista_nombre}
                  </div>
                  <div style={{ fontSize: '11px', color: '#bbb' }}>{item.fecha_vigencia}</div>
                </td>
                <td style={{ ...t.td, textAlign: 'right', fontFamily: 'monospace', fontWeight: 500, color: esHistorico ? '#aaa' : '#333' }}>
                  {item.precio_unidad != null ? formatearPrecio(item.precio_unidad) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------
// Cuadro B izquierdo: Costos + escenarios comerciales
// ------------------------------------------------------------------
function CuadrosCostos({ precios, params }: {
  precios: PreciosCalculados;
  params: ParamsCalculo | null;
}) {
  const verCostos = true; // admin y consulta ven todo en Consulta Rápida
  type Fila = { label: string; valor: string; color?: string; negrita?: boolean; sep?: true };

  const filas: Fila[] = [
    ...(verCostos ? [
      { label: 'Precio Lista s/IVA',         valor: formatearPrecio(precios.precio_lista_sin_iva) },
      { label: 'Precio Lista c/IVA',          valor: formatearPrecio(precios.precio_lista_con_iva) },
      { label: 'Costo Neto c/IVA',            valor: formatearPrecio(precios.costo_neto), color: '#c0392b', negrita: true },
      { sep: true as const, label: '', valor: '' },
    ] : []),
    { label: 'Precio Revendedora Mayorista',  valor: formatearPrecio(precios.precio_revendedora), color: '#6a1b9a', negrita: true },
    { label: 'Precio Mayorista',              valor: formatearPrecio(precios.precio_mayorista),   color: '#1565c0', negrita: true },
    { label: 'Precio Catálogo',               valor: formatearPrecio(precios.precio_catalogo),    color: '#1565c0', negrita: true },
    ...(verCostos && params ? [
      { sep: true as const, label: '', valor: '' },
      { label: 'IVA aplicado',    valor: `${(params.iva_porcentaje * 100).toFixed(0)}%`, color: '#888' },
      { label: 'Desc. aplicado',  valor: `${(params.descuento_costo_porcentaje * 100).toFixed(0)}%`, color: '#888' },
    ] : []),
    ...(precios.precio_especial != null ? [
      { sep: true as const, label: '', valor: '' },
      { label: '⭐ Precio Especial', valor: formatearPrecio(precios.precio_especial), color: '#c0392b', negrita: true },
    ] : []),
  ];

  return (
    <div style={cc.wrap}>
      <div style={cc.titulo}>Costos y escenarios</div>
      <table style={cc.tabla}>
        <tbody>
          {filas.map((f, i) => {
            if (f.sep) return <tr key={i}><td colSpan={2} style={cc.sep} /></tr>;
            return (
              <tr key={i}>
                <td style={cc.tdLabel}>{f.label}</td>
                <td style={{ ...cc.tdVal, color: f.color ?? '#1a1a2e', fontWeight: f.negrita ? 700 : 400 }}>{f.valor}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------
// Cuadro B central: Precios de Venta Local (el más importante)
// ------------------------------------------------------------------
function CuadroLocal({ precios }: { precios: PreciosCalculados }) {
  const items = [
    { label: 'Vta. Local × 1,5',  precio: precios.precio_local_1_5  },
    { label: 'Vta. Local × 1,6',  precio: precios.precio_local_1_6  },
    { label: 'Vta. Local × 1,75', precio: precios.precio_local_1_75 },
    { label: 'Vta. Local × 1,8',  precio: precios.precio_local_1_8  },
  ];
  return (
    <div style={cl.wrap}>
      <div style={cl.titulo}>Precios de Venta Local</div>
      <div style={cl.grid}>
        {items.map((item) => (
          <div key={item.label} style={cl.item}>
            <div style={cl.itemLabel}>{item.label}</div>
            <div style={cl.itemPrecio}>{formatearPrecio(item.precio)}</div>
          </div>
        ))}
      </div>
      {precios.precio_sugerido != null && (
        <div style={cl.sugerido}>
          <span style={cl.sugLabel}>Precio Sugerido Cocot</span>
          <span style={cl.sugVal}>{formatearPrecio(precios.precio_sugerido)}</span>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Cuadro B derecho: Rentabilidad precios locales vs costos
// ------------------------------------------------------------------
function CuadroRentabilidad({ precios }: { precios: PreciosCalculados }) {
  const filas = [
    { label: '× 1,5',  neto: precios.util_local_1_5_neto,  neto_pct: precios.util_local_1_5_neto_pct,  iva: precios.util_local_1_5_iva,  iva_pct: precios.util_local_1_5_iva_pct  },
    { label: '× 1,6',  neto: precios.util_local_1_6_neto,  neto_pct: precios.util_local_1_6_neto_pct,  iva: precios.util_local_1_6_iva,  iva_pct: precios.util_local_1_6_iva_pct  },
    { label: '× 1,75', neto: precios.util_local_1_75_neto, neto_pct: precios.util_local_1_75_neto_pct, iva: precios.util_local_1_75_iva, iva_pct: precios.util_local_1_75_iva_pct },
    { label: '× 1,8',  neto: precios.util_local_1_8_neto,  neto_pct: precios.util_local_1_8_neto_pct,  iva: precios.util_local_1_8_iva,  iva_pct: precios.util_local_1_8_iva_pct  },
  ];
  return (
    <div style={cr.wrap}>
      <div style={cr.titulo}>Rentabilidad</div>
      <div style={cr.subtit}>Precios Locales vs Costos</div>
      <table style={cr.tabla}>
        <thead>
          <tr>
            <th style={cr.th}>Escenario</th>
            <th style={cr.thN}>vs Costo Neto</th>
            <th style={cr.thN}>%</th>
            <th style={cr.thN}>vs c/IVA</th>
            <th style={cr.thN}>%</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.label} style={cr.tr}>
              <td style={cr.td}><strong>{f.label}</strong></td>
              <td style={cr.tdN}>{formatearPrecio(f.neto)}</td>
              <td style={{ ...cr.tdN, color: f.neto_pct >= 0 ? '#27ae60' : '#e74c3c', fontWeight: 700 }}>{formatearPct(f.neto_pct)}</td>
              <td style={cr.tdN}>{formatearPrecio(f.iva)}</td>
              <td style={{ ...cr.tdN, color: f.iva_pct >= 0 ? '#27ae60' : '#e74c3c', fontWeight: 700 }}>{formatearPct(f.iva_pct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------
// Cuadro C: Promos
// ------------------------------------------------------------------
function CuadroPromos({ precios }: { precios: PreciosCalculados }) {
  return (
    <div style={cp.wrap}>
      <div style={cp.titulo}>Promos — Base Vta. Local × 1,8</div>
      <div style={cp.grid}>
        <div style={cp.item}>
          <div style={cp.label}>Promo 2×1</div>
          <div style={cp.val}>{formatearPrecio(precios.promo_2x1)}</div>
        </div>
        <div style={cp.item}>
          <div style={cp.label}>Promo 3×1</div>
          <div style={cp.val}>{formatearPrecio(precios.promo_3x1)}</div>
        </div>
        <div style={cp.item}>
          <div style={cp.label}>Cada una</div>
          <div style={cp.val}>{formatearPrecio(precios.precio_local_1_8)}</div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Simulador temporal (solo admin)
// ------------------------------------------------------------------
function Simulador({ params, onChange, onReset, modificado }: {
  params: ParamsCalculo;
  onChange: (p: ParamsCalculo) => void;
  onReset: () => void;
  modificado: boolean;
}) {
  const set = (campo: keyof ParamsCalculo, v: number) => onChange({ ...params, [campo]: v });
  const campos: [keyof ParamsCalculo, string][] = [
    ['iva_porcentaje', 'IVA'],
    ['descuento_costo_porcentaje', 'Desc.'],
    ['margen_mayorista_porcentaje', 'May.'],
    ['margen_catalogo_porcentaje', 'Cat.'],
    ['margen_revendedora_porcentaje', 'Rev.'],
  ];
  return (
    <div style={sim.wrap}>
      <div style={sim.header}>
        <span style={sim.tit}>🔧 Simulador de márgenes</span>
        {modificado && (
          <span style={sim.aviso}>
            ⚠️ Temporal — no se guarda
            <button style={sim.btnReset} onClick={onReset}>Restaurar</button>
          </span>
        )}
      </div>
      <div style={sim.grid}>
        {campos.map(([campo, label]) => (
          <div key={campo} style={sim.campo}>
            <label style={sim.label}>{label}</label>
            <div style={sim.row}>
              <input style={sim.input} type="number" step="0.01" min="0" max="2"
                value={params[campo] as number}
                onChange={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v) && v >= 0) set(campo, v); }} />
              <span style={sim.pct}>{((params[campo] as number) * 100).toFixed(0)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------------
export function ConsultaRapida() {
  const {
    query, setQuery, rubro, setRubro,
    busquedaParcial, setBusquedaParcial,
    incluirNoVigentes, setIncluirNoVigentes,
    sinResultadoVigente,
    queryEsCodigo,
    resultados, seleccionado, configBD,
    simParams, setSimParams, simModificado, resetearSimulacion,
    cargando, error, seleccionar, limpiar,
  } = useConsultaRapida();

  const { esAdmin } = useAuth();
  const { articulo, precios } = seleccionado ?? {};

  const codigoNorm  = query.trim().replace(',', '.');
  const exactosIds  = new Set(resultados.filter((r) => r.codigo_normalizado === codigoNorm).map((r) => r.id));
  const hayPanel    = !!(articulo && precios);

  return (
    <div style={s.page}>

      {/* ── ZONA SUPERIOR ── */}
      <h2 style={s.titulo}>Consulta Rápida de Precios</h2>

      {esAdmin && !configBD && (
        <div style={s.warnBox}>⚠️ Sin configuración comercial activa. Configurá márgenes en "Configuración".</div>
      )}

      <div style={s.barra}>
        <input style={s.inputQ} placeholder="Código (7, 220, 5600.3…) o descripción..."
          value={query} onChange={(e) => { setQuery(e.target.value); seleccionar(null); }} autoFocus />
        <input style={{ ...s.inputQ, maxWidth: '160px' }} placeholder="Rubro..."
          value={rubro} onChange={(e) => { setRubro(e.target.value); seleccionar(null); }} />
        {(query || rubro) && <button style={s.btnLimpiar} onClick={limpiar}>✕ Limpiar</button>}
      </div>

      {queryEsCodigo && (
        <label style={s.checkRow}>
          <input type="checkbox" checked={busquedaParcial}
            onChange={(e) => setBusquedaParcial(e.target.checked)} style={{ marginRight: '6px' }} />
          Mostrar coincidencias parciales de código
          <span style={s.checkHint}>
            {busquedaParcial ? `— activo: códigos que contienen "${query.trim()}"` : `— solo código exacto: ${codigoNorm}`}
          </span>
        </label>
      )}

      <label style={s.checkRow}>
        <input type="checkbox" checked={incluirNoVigentes}
          onChange={(e) => setIncluirNoVigentes(e.target.checked)} style={{ marginRight: '6px' }} />
        Incluir artículos no vigentes / históricos
        <span style={s.checkHint}>— mallas, temporada anterior, discontinuados, stock remanente</span>
      </label>

      {/* Aviso: código existe solo en historial y checkbox desactivado */}
      {sinResultadoVigente && !incluirNoVigentes && (
        <div style={s.warnNoVigente}>
          <strong>Sin resultado vigente.</strong>
          {' '}Este código no figura en ninguna lista vigente actual.
          Activá <em>"Incluir artículos no vigentes"</em> para buscar en listas anteriores.
        </div>
      )}

      {simParams && (
        <Simulador params={simParams} onChange={setSimParams}
          onReset={resetearSimulacion} modificado={simModificado} />
      )}

      {cargando && <div style={s.hint}>Buscando...</div>}
      {error    && <div style={s.errorBox}>{error}</div>}
      {!query && !rubro && !cargando && (
        <div style={s.hint}>
          Escribí un código (<code style={s.codEx}>7</code>, <code style={s.codEx}>220</code>,{' '}
          <code style={s.codEx}>5600.3</code>) o descripción.
        </div>
      )}

      {/* ── TABLA ── */}
      {resultados.length > 0 && (
        <div style={{ marginBottom: '16px' }}>
          <div style={s.countRow}>
            <span>{resultados.length} resultado(s)</span>
            {exactosIds.size > 0 && queryEsCodigo && (
              <span style={s.badgeExacto}>{exactosIds.size} exacto{exactosIds.size > 1 ? 's' : ''}</span>
            )}
            {exactosIds.size > 1 && (
              <span style={s.badgeDup}>⚠ Artículo duplicado en listas vigentes</span>
            )}
            {hayPanel && <span style={s.hintCambio}>Hacé clic en otra fila para cambiar la selección</span>}
          </div>
          <TablaResultados resultados={resultados} query={query}
            activaId={articulo?.id} exactosIds={exactosIds}
            onSeleccionar={(item) => seleccionar(articulo?.id === item.id ? null : item)} />
        </div>
      )}

      {/* ── PANEL DE DETALLE ── */}
      {hayPanel && (
        <div style={s.panel}>
          {/* Alerta: artículo no vigente */}
          {articulo?.es_historico && (
            <div style={s.alertaNoVigente}>
              <strong>⚠ Este artículo no figura en la última lista vigente.</strong>
              <div style={{ marginTop: '4px', fontSize: '12px', lineHeight: 1.5 }}>
                Puede corresponder a mallas, temporada anterior, discontinuado o stock remanente.
                Verificar disponibilidad antes de vender.
                <br/>
                <span style={{ color: '#7a5800' }}>
                  Última lista donde apareció: <strong>{articulo.lista_nombre}</strong> — {articulo.fecha_vigencia}
                </span>
              </div>
            </div>
          )}
          {/* Etiqueta corregido manualmente */}
          {(articulo as PrecioVigente & { fue_corregido?: boolean; fecha_correccion?: string }).fue_corregido && (
            <div style={s.corrBox}>
              ✏️ Precio corregido manualmente
              {(articulo as PrecioVigente & { fecha_correccion?: string }).fecha_correccion && (
                <span style={{ marginLeft: '8px', fontWeight: 400, fontSize: '12px' }}>
                  — {new Date((articulo as PrecioVigente & { fecha_correccion?: string }).fecha_correccion!).toLocaleDateString('es-AR')}
                </span>
              )}
            </div>
          )}
          {/* B — Fila de 3 cuadros */}
          <div style={s.fila3}>
            <CuadrosCostos precios={precios!} params={simParams} />
            <CuadroLocal precios={precios!} />
            <CuadroRentabilidad precios={precios!} />
          </div>

          {/* C — Promos */}
          <CuadroPromos precios={precios!} />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// ESTILOS
// ------------------------------------------------------------------
const s = {
  page:       { padding: '24px', maxWidth: '1280px', margin: '0 auto' } as React.CSSProperties,
  titulo:     { fontSize: '20px', fontWeight: 600, marginBottom: '14px', color: '#1a1a2e' } as React.CSSProperties,
  warnBox:    { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#856404', fontSize: '13px' } as React.CSSProperties,
  errorBox:   { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  barra:      { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap' as const },
  inputQ:     { flex: 1, minWidth: '200px', padding: '10px 14px', border: '2px solid #1E6FD9', borderRadius: '7px', fontSize: '15px' } as React.CSSProperties,
  btnLimpiar: { padding: '9px 14px', background: '#fff', border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', color: '#666' } as React.CSSProperties,
  checkRow:   { display: 'flex', alignItems: 'center', fontSize: '13px', color: '#444', marginBottom: '10px', cursor: 'pointer' } as React.CSSProperties,
  checkHint:  { marginLeft: '6px', fontSize: '11px', color: '#888', fontStyle: 'italic' } as React.CSSProperties,
  hint:       { color: '#888', fontSize: '14px', padding: '12px 0' } as React.CSSProperties,
  codEx:      { background: '#f0f0f0', padding: '1px 6px', borderRadius: '3px', fontFamily: 'monospace', fontSize: '13px' } as React.CSSProperties,
  countRow:   { display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#888', marginBottom: '6px' } as React.CSSProperties,
  badgeExacto:{ background: '#bbf7d0', color: '#166534', padding: '1px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 700 } as React.CSSProperties,
  badgeDup:   { background: '#fff3cd', color: '#856404', padding: '1px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 700 } as React.CSSProperties,
  hintCambio: { fontSize: '11px', color: '#bbb', fontStyle: 'italic' } as React.CSSProperties,
  corrBox:    { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: '6px', padding: '7px 14px', fontSize: '13px', fontWeight: 600, color: '#856404' } as React.CSSProperties,
  warnNoVigente:   { background: '#f3e8ff', border: '1px solid #d8b4fe', borderRadius: '6px', padding: '10px 14px', fontSize: '13px', color: '#6b21a8', marginBottom: '8px' } as React.CSSProperties,
  alertaNoVigente: { background: '#fff7ed', border: '1px solid #fdba74', borderRadius: '8px', padding: '12px 16px', fontSize: '13px', color: '#9a3412' } as React.CSSProperties,
  panel:      { display: 'flex', flexDirection: 'column' as const, gap: '12px' },
  fila3:      { display: 'grid', gridTemplateColumns: '1fr 1.5fr 1.3fr', gap: '12px', alignItems: 'start' } as React.CSSProperties,
};

const t = {
  wrap:       { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:      { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  th:         { background: '#f5f5f5', padding: '7px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:         { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  trActiva:   { background: '#dbeafe' } as React.CSSProperties,
  trExacta:   { background: '#f0fff4' } as React.CSSProperties,
  trHistorico:{ background: '#fafafa', opacity: 0.85 } as React.CSSProperties,
  td:         { padding: '7px 10px', verticalAlign: 'middle' as const },
  dim:        { color: '#777', fontSize: '12px' } as React.CSSProperties,
  cod:        { background: '#f0f0f0', padding: '1px 6px', borderRadius: '3px', fontFamily: 'monospace', fontSize: '12px' } as React.CSSProperties,
  tagExacto:   { marginLeft: '5px', fontSize: '9px', background: '#bbf7d0', color: '#166534', padding: '1px 4px', borderRadius: '6px', fontWeight: 700, textTransform: 'uppercase' as const },
  tagHistorico:{ marginLeft: '5px', fontSize: '9px', background: '#ede9fe', color: '#6d28d9', padding: '1px 4px', borderRadius: '6px', fontWeight: 700, textTransform: 'uppercase' as const },
  tagEsp:     { marginLeft: '4px', fontSize: '11px', color: '#f57f17' } as React.CSSProperties,
};

const cc = {
  wrap:    { background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden' } as React.CSSProperties,
  titulo:  { background: '#f5f5f5', padding: '8px 14px', fontSize: '11px', fontWeight: 700, color: '#555', borderBottom: '1px solid #e0e0e0', textTransform: 'uppercase' as const, letterSpacing: '0.05em' } as React.CSSProperties,
  tabla:   { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  tdLabel: { padding: '5px 14px', color: '#666' } as React.CSSProperties,
  tdVal:   { padding: '5px 14px', textAlign: 'right' as const, fontFamily: 'monospace' } as React.CSSProperties,
  sep:     { height: '5px', background: '#f8f8f8' } as React.CSSProperties,
};

const cl = {
  wrap:      { background: '#1E6FD9', borderRadius: '8px', padding: '16px 18px', color: '#fff' } as React.CSSProperties,
  titulo:    { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.08em', marginBottom: '14px', color: 'rgba(255,255,255,.7)' } as React.CSSProperties,
  grid:      { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' } as React.CSSProperties,
  item:      { background: 'rgba(255,255,255,.15)', borderRadius: '6px', padding: '10px 12px' } as React.CSSProperties,
  itemLabel: { fontSize: '11px', color: 'rgba(255,255,255,.7)', marginBottom: '4px' } as React.CSSProperties,
  itemPrecio:{ fontSize: '19px', fontWeight: 700, fontFamily: 'monospace' } as React.CSSProperties,
  sugerido:  { background: 'rgba(0,0,0,.2)', borderRadius: '6px', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } as React.CSSProperties,
  sugLabel:  { fontSize: '12px', color: 'rgba(255,255,255,.8)' } as React.CSSProperties,
  sugVal:    { fontSize: '16px', fontWeight: 700, fontFamily: 'monospace' } as React.CSSProperties,
};

const cr = {
  wrap:   { background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden' } as React.CSSProperties,
  titulo: { background: '#f5f5f5', padding: '8px 14px', fontSize: '11px', fontWeight: 700, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.05em' } as React.CSSProperties,
  subtit: { padding: '3px 14px 8px', fontSize: '11px', color: '#999' } as React.CSSProperties,
  tabla:  { width: '100%', borderCollapse: 'collapse' as const, fontSize: '11px' },
  th:     { background: '#fafafa', padding: '5px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#666', borderBottom: '1px solid #eee', whiteSpace: 'nowrap' as const },
  thN:    { background: '#fafafa', padding: '5px 8px', textAlign: 'right' as const, fontWeight: 600, color: '#666', borderBottom: '1px solid #eee', whiteSpace: 'nowrap' as const },
  tr:     { borderBottom: '1px solid #f4f4f4' } as React.CSSProperties,
  td:     { padding: '6px 10px', color: '#333' } as React.CSSProperties,
  tdN:    { padding: '6px 8px', textAlign: 'right' as const, fontFamily: 'monospace' } as React.CSSProperties,
};

const cp = {
  wrap:  { background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '12px 18px' } as React.CSSProperties,
  titulo:{ fontSize: '11px', fontWeight: 700, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.05em', marginBottom: '10px' } as React.CSSProperties,
  grid:  { display: 'flex', gap: '14px', flexWrap: 'wrap' as const },
  item:  { background: '#f8f8f8', borderRadius: '6px', padding: '8px 22px', textAlign: 'center' as const } as React.CSSProperties,
  label: { fontSize: '11px', color: '#888', marginBottom: '3px' } as React.CSSProperties,
  val:   { fontSize: '20px', fontWeight: 700, fontFamily: 'monospace', color: '#1a1a2e' } as React.CSSProperties,
};

const sim = {
  wrap:     { background: '#fffbf0', border: '1px solid #ffe082', borderRadius: '8px', padding: '10px 14px', marginBottom: '10px' } as React.CSSProperties,
  header:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap' as const, gap: '6px' },
  tit:      { fontSize: '12px', fontWeight: 700, color: '#856404' } as React.CSSProperties,
  aviso:    { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#c0392b' } as React.CSSProperties,
  btnReset: { padding: '2px 8px', background: '#fff', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' } as React.CSSProperties,
  grid:     { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' } as React.CSSProperties,
  campo:    { display: 'flex', flexDirection: 'column' as const, gap: '3px' },
  label:    { fontSize: '10px', fontWeight: 600, color: '#555' } as React.CSSProperties,
  row:      { display: 'flex', alignItems: 'center', gap: '4px' } as React.CSSProperties,
  input:    { width: '100%', padding: '5px 6px', border: '1px solid #ddd', borderRadius: '4px', fontSize: '12px' } as React.CSSProperties,
  pct:      { fontSize: '11px', color: '#1E6FD9', fontWeight: 600, minWidth: '32px' } as React.CSSProperties,
};
