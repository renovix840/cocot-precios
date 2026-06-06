// src/components/BusquedaRapida.tsx
import React from 'react';
import { useBusqueda } from '../hooks/useBusqueda';
import type { PrecioVigente } from '../types';

// ------------------------------------------------------------------
// Highlight de texto coincidente
// ------------------------------------------------------------------
function Highlight({ texto, query }: { texto: string; query: string }) {
  if (!query.trim()) return <>{texto}</>;
  const re    = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  const parts = texto.split(re);
  return (
    <>
      {parts.map((p, i) =>
        re.test(p)
          ? <mark key={i} style={s.mark}>{p}</mark>
          : <span key={i}>{p}</span>
      )}
    </>
  );
}

// ------------------------------------------------------------------
// Fila de resultado
// ------------------------------------------------------------------
function FilaResultado({
  item, query, seleccionado, onSeleccionar,
}: {
  item: PrecioVigente;
  query: string;
  seleccionado: boolean;
  onSeleccionar: () => void;
}) {
  return (
    <tr
      style={{ ...s.tr, ...(seleccionado ? s.trSelected : {}), cursor: 'pointer' }}
      onClick={onSeleccionar}
    >
      <td style={s.td}>
        <code style={s.codigo}>{item.codigo_original}</code>
      </td>
      <td style={s.td}>
        <Highlight texto={item.descripcion} query={query} />
        {item.tiene_precio_especial && (
          <span style={s.tagEspecial}>⭐ especial</span>
        )}
      </td>
      <td style={{ ...s.td, color: '#777' }}>{item.rubro ?? '—'}</td>
      <td style={{ ...s.td, color: '#777' }}>{item.linea  ?? '—'}</td>
      <td style={{ ...s.td, color: '#777' }}>{item.color  ?? '—'}</td>
      <td style={{ ...s.td, color: '#777' }}>{item.talle  ?? '—'}</td>
      <td style={{ ...s.td, ...s.numTd }}>
        {item.precio_unidad != null
          ? `$${item.precio_unidad.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
          : '—'}
      </td>
      <td style={{ ...s.td, ...s.numTd }}>
        {item.precio_pack != null
          ? `$${item.precio_pack.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
          : '—'}
      </td>
      <td style={{ ...s.td, ...s.numTd }}>
        {item.precio_docena != null
          ? `$${item.precio_docena.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
          : '—'}
      </td>
      <td style={{ ...s.td, fontSize: '11px', color: '#888' }}>
        <div>{item.lista_tipo}</div>
        <div>{item.fecha_vigencia}</div>
      </td>
    </tr>
  );
}

// ------------------------------------------------------------------
// Panel de detalle del artículo seleccionado
// ------------------------------------------------------------------
function PanelDetalle({
  item, especiales, cargandoEspeciales,
}: {
  item: PrecioVigente;
  especiales: ReturnType<typeof useBusqueda>['especiales'];
  cargandoEspeciales: boolean;
}) {
  return (
    <div style={s.panel}>
      <div style={s.panelTitulo}>
        <code style={s.codigo}>{item.codigo_original}</code>
        <span style={{ marginLeft: '10px', fontWeight: 600, color: '#1a1a2e' }}>{item.descripcion}</span>
      </div>

      <div style={s.panelGrid}>
        <Dato label="Rubro"       value={item.rubro}        />
        <Dato label="Línea"       value={item.linea}        />
        <Dato label="Color"       value={item.color}        />
        <Dato label="Talle"       value={item.talle}        />
        <Dato label="Lista"       value={item.lista_nombre} />
        <Dato label="Tipo"        value={item.lista_tipo}   />
        <Dato label="Vigencia"    value={item.fecha_vigencia} />
        <Dato label="Proveedor"   value={item.proveedor}    />
      </div>

      <div style={s.preciosRow}>
        {item.precio_unidad  != null && <PrecioBox label="Unidad"  precio={item.precio_unidad} />}
        {item.precio_pack    != null && (
          <PrecioBox
            label={`Pack${item.precio_pack_cantidad ? ` x${item.precio_pack_cantidad}` : ''}`}
            precio={item.precio_pack}
          />
        )}
        {item.precio_docena  != null && <PrecioBox label="Docena"  precio={item.precio_docena} />}
        {item.precio_sugerido       && <PrecioBox label="Sugerido" precio={null} texto={item.precio_sugerido} />}
      </div>

      {/* Precios especiales */}
      {item.tiene_precio_especial && (
        <div style={s.especialBox}>
          <div style={s.especialTit}>⭐ Precios especiales disponibles</div>
          {cargandoEspeciales && <div style={{ color: '#888', fontSize: '13px' }}>Cargando...</div>}
          {especiales.map((e, i) => (
            <div key={i} style={s.especialFila}>
              <div style={{ fontWeight: 500 }}>{e.lista_nombre}</div>
              <div style={{ fontSize: '12px', color: '#555' }}>
                {e.condicion_pago && <span>{e.condicion_pago} · </span>}
                {e.minimo_compra  && <span>Mín: {e.minimo_compra} · </span>}
                Vigencia: {e.fecha_vigencia}
              </div>
              <div style={s.preciosRow}>
                {e.precio_unidad != null && <PrecioBox label="Unidad"  precio={e.precio_unidad} small />}
                {e.precio_pack   != null && <PrecioBox label="Pack"    precio={e.precio_pack}   small />}
                {e.precio_docena != null && <PrecioBox label="Docena"  precio={e.precio_docena} small />}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Dato({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div style={s.datoLabel}>{label}</div>
      <div style={s.datoValue}>{value ?? '—'}</div>
    </div>
  );
}

function PrecioBox({ label, precio, texto, small }: {
  label: string; precio: number | null; texto?: string; small?: boolean;
}) {
  const val = precio != null
    ? `$${precio.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
    : texto ?? '—';
  return (
    <div style={{ ...s.precioBox, ...(small ? s.precioBoxSmall : {}) }}>
      <div style={s.precioLabel}>{label}</div>
      <div style={s.precioVal}>{val}</div>
    </div>
  );
}

// ------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------------
export function BusquedaRapida() {
  const {
    query, setQuery,
    rubro, setRubro,
    rubros,
    resultados,
    cargando, error,
    seleccionado, especiales, cargandoEspeciales,
    seleccionar, limpiar,
  } = useBusqueda();

  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Consulta Rápida de Precios</h2>

      {/* Barra de búsqueda */}
      <div style={s.barraRow}>
        <input
          style={s.inputBusqueda}
          placeholder="Buscar por código, descripción o rubro..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); seleccionar(null); }}
          autoFocus
        />
        <select
          style={s.selectRubro}
          value={rubro}
          onChange={(e) => { setRubro(e.target.value); seleccionar(null); }}
        >
          <option value="">Todos los rubros</option>
          {rubros.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        {(query || rubro) && (
          <button style={s.btnLimpiar} onClick={limpiar}>✕ Limpiar</button>
        )}
      </div>

      {cargando && <div style={s.hint}>Buscando...</div>}
      {error    && <div style={s.errorBox}>{error}</div>}
      {!query && !rubro && !cargando && (
        <div style={s.hint}>Escribí un código o descripción para buscar, o seleccioná un rubro.</div>
      )}

      {/* Resultados */}
      {resultados.length > 0 && (
        <>
          <div style={s.resultCount}>
            {resultados.length} resultado(s){resultados.length === 80 ? ' (mostrando primeros 80)' : ''}
          </div>

          <div style={s.tableWrap}>
            <table style={s.tabla}>
              <thead>
                <tr>
                  {['Código', 'Descripción', 'Rubro', 'Línea', 'Color', 'Talle', 'Unidad', 'Pack', 'Docena', 'Lista'].map((h) => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resultados.map((item) => (
                  <FilaResultado
                    key={item.id}
                    item={item}
                    query={query}
                    seleccionado={seleccionado?.id === item.id}
                    onSeleccionar={() => seleccionar(seleccionado?.id === item.id ? null : item)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Panel de detalle */}
      {seleccionado && (
        <PanelDetalle
          item={seleccionado}
          especiales={especiales}
          cargandoEspeciales={cargandoEspeciales}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------
const s = {
  wrap:           { padding: '24px', maxWidth: '1200px', margin: '0 auto' } as React.CSSProperties,
  titulo:         { fontSize: '20px', fontWeight: 600, marginBottom: '16px', color: '#1a1a2e' } as React.CSSProperties,
  barraRow:       { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' as const },
  inputBusqueda:  { flex: 1, minWidth: '240px', padding: '9px 12px', border: '1px solid #1E6FD9', borderRadius: '6px', fontSize: '14px', outline: 'none' } as React.CSSProperties,
  selectRubro:    { padding: '9px 10px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  btnLimpiar:     { padding: '8px 14px', background: '#fff', border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', color: '#666' } as React.CSSProperties,
  hint:           { color: '#888', fontSize: '14px', padding: '16px 0' } as React.CSSProperties,
  resultCount:    { fontSize: '12px', color: '#888', marginBottom: '8px' } as React.CSSProperties,
  errorBox:       { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px', color: '#c0392b', fontSize: '13px', marginBottom: '12px' } as React.CSSProperties,
  tableWrap:      { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px', marginBottom: '20px' },
  tabla:          { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  th:             { background: '#f5f5f5', padding: '8px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:             { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  trSelected:     { background: '#e8f4fd', borderBottom: '1px solid #b8d9f5' } as React.CSSProperties,
  td:             { padding: '7px 10px', verticalAlign: 'middle' as const },
  numTd:          { textAlign: 'right' as const, fontFamily: 'monospace' } as React.CSSProperties,
  codigo:         { background: '#f0f0f0', padding: '1px 6px', borderRadius: '3px', fontFamily: 'monospace', fontSize: '12px' } as React.CSSProperties,
  tagEspecial:    { marginLeft: '6px', fontSize: '10px', background: '#fff8e1', color: '#f57f17', padding: '1px 5px', borderRadius: '8px', fontWeight: 600 } as React.CSSProperties,
  mark:           { background: '#ffe082', borderRadius: '2px', padding: '0 1px' } as React.CSSProperties,
  panel:          { marginTop: '16px', background: '#fff', border: '1px solid #1E6FD9', borderRadius: '10px', padding: '20px' } as React.CSSProperties,
  panelTitulo:    { marginBottom: '16px', fontSize: '15px', display: 'flex', alignItems: 'center' } as React.CSSProperties,
  panelGrid:      { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px', marginBottom: '16px' } as React.CSSProperties,
  datoLabel:      { fontSize: '11px', color: '#888', marginBottom: '2px' } as React.CSSProperties,
  datoValue:      { fontSize: '13px', color: '#333', fontWeight: 500 } as React.CSSProperties,
  preciosRow:     { display: 'flex', gap: '10px', flexWrap: 'wrap' as const, marginTop: '8px' },
  precioBox:      { background: '#f0f7ff', border: '1px solid #c8dff7', borderRadius: '8px', padding: '10px 16px', textAlign: 'center' as const, minWidth: '100px' },
  precioBoxSmall: { padding: '6px 12px', minWidth: '80px' } as React.CSSProperties,
  precioLabel:    { fontSize: '11px', color: '#555', marginBottom: '4px' } as React.CSSProperties,
  precioVal:      { fontSize: '16px', fontWeight: 700, color: '#1E6FD9', fontFamily: 'monospace' } as React.CSSProperties,
  especialBox:    { marginTop: '16px', background: '#fffdf0', border: '1px solid #ffe082', borderRadius: '8px', padding: '14px' } as React.CSSProperties,
  especialTit:    { fontWeight: 600, color: '#856404', marginBottom: '10px', fontSize: '13px' } as React.CSSProperties,
  especialFila:   { marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #fff3cd' } as React.CSSProperties,
};
