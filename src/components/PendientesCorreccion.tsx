// src/components/PendientesCorreccion.tsx
// Bandeja persistente de artículos con error de importación.
import React from 'react';
import { usePendientes } from '../hooks/usePendientes';
import type { ArticuloPendiente, EstadoPendiente } from '../types';

const ESTADOS: { value: EstadoPendiente | null; label: string }[] = [
  { value: 'pendiente',   label: 'Pendientes'  },
  { value: 'corregido',   label: 'Corregidos'  },
  { value: 'descartado',  label: 'Descartados' },
  { value: null,          label: 'Todos'       },
];

// ------------------------------------------------------------------
// Fila editable de un pendiente
// ------------------------------------------------------------------
function FilaPendiente({ p, guardando, onCampo, onCorregir, onDescartar }: {
  p: ArticuloPendiente;
  guardando: string | null;
  onCampo: (id: string, campo: keyof ArticuloPendiente, valor: string | number | null) => void;
  onCorregir: (p: ArticuloPendiente) => void;
  onDescartar: (id: string) => void;
}) {
  const esPendiente  = p.estado === 'pendiente';
  const enProceso    = guardando === p.id;

  return (
    <tr style={{ ...s.tr, ...(esPendiente ? {} : s.trInactiva) }}>
      {/* Lista / Archivo */}
      <td style={s.td}>
        <div style={{ fontSize: '12px', fontWeight: 500, color: '#333' }}>{p.lista_nombre ?? '—'}</div>
        <div style={{ fontSize: '11px', color: '#888' }}>{p.archivo_origen?.split(/[\\/]/).pop() ?? ''}</div>
        <div style={{ fontSize: '10px', color: '#bbb' }}>fila {(p.fila_original ?? 0) + 1}</div>
      </td>

      {/* Motivo */}
      <td style={{ ...s.td, color: '#c0392b', fontSize: '11px', maxWidth: '140px' }}>
        {p.motivo_error}
      </td>

      {/* Código */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={s.input}
            defaultValue={p.codigo_corregido ?? p.codigo_detectado ?? ''}
            placeholder="Código"
            onBlur={(e) => onCampo(p.id, 'codigo_corregido', e.target.value || null)}
          />
        ) : (
          <code style={s.cod}>{p.codigo_corregido ?? p.codigo_detectado ?? '—'}</code>
        )}
      </td>

      {/* Descripción */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={{ ...s.input, minWidth: '160px' }}
            defaultValue={p.descripcion_corregida ?? p.descripcion_detectada ?? ''}
            placeholder="Descripción"
            onBlur={(e) => onCampo(p.id, 'descripcion_corregida', e.target.value || null)}
          />
        ) : (
          <span style={{ fontSize: '12px' }}>{p.descripcion_corregida ?? p.descripcion_detectada ?? '—'}</span>
        )}
      </td>

      {/* Precio */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={{ ...s.input, maxWidth: '80px' }}
            type="number"
            defaultValue={p.precio_corregido ?? p.precio_detectado ?? ''}
            placeholder="Precio"
            onBlur={(e) => {
              const v = parseFloat(e.target.value);
              onCampo(p.id, 'precio_corregido', isNaN(v) ? null : v);
            }}
          />
        ) : (
          <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
            {p.precio_corregido != null ? `$${p.precio_corregido.toLocaleString('es-AR')}` : p.precio_detectado ?? '—'}
          </span>
        )}
      </td>

      {/* Color */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={{ ...s.input, maxWidth: '80px' }}
            defaultValue={p.color_corregido ?? p.color_detectado ?? ''}
            placeholder="Color"
            onBlur={(e) => onCampo(p.id, 'color_corregido', e.target.value || null)}
          />
        ) : (
          <span style={{ fontSize: '12px', color: '#666' }}>{p.color_corregido ?? p.color_detectado ?? '—'}</span>
        )}
      </td>

      {/* Talle */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={{ ...s.input, maxWidth: '70px' }}
            defaultValue={p.talle_corregido ?? p.talle_detectado ?? ''}
            placeholder="Talle"
            onBlur={(e) => onCampo(p.id, 'talle_corregido', e.target.value || null)}
          />
        ) : (
          <span style={{ fontSize: '12px', color: '#666' }}>{p.talle_corregido ?? p.talle_detectado ?? '—'}</span>
        )}
      </td>

      {/* Rubro */}
      <td style={s.td}>
        {esPendiente ? (
          <input style={{ ...s.input, maxWidth: '100px' }}
            defaultValue={p.rubro_corregido ?? p.rubro_detectado ?? ''}
            placeholder="Rubro"
            onBlur={(e) => onCampo(p.id, 'rubro_corregido', e.target.value || null)}
          />
        ) : (
          <span style={{ fontSize: '12px', color: '#666' }}>{p.rubro_corregido ?? p.rubro_detectado ?? '—'}</span>
        )}
      </td>

      {/* Estado */}
      <td style={s.td}>
        <span style={{
          ...s.badge,
          background: p.estado === 'pendiente' ? '#fff8e1'
                    : p.estado === 'corregido' ? '#e8f5e9' : '#f5f5f5',
          color:      p.estado === 'pendiente' ? '#856404'
                    : p.estado === 'corregido' ? '#2e7d32' : '#888',
        }}>
          {p.estado}
        </span>
        {p.corregido_at && (
          <div style={{ fontSize: '10px', color: '#bbb', marginTop: '2px' }}>
            {new Date(p.corregido_at).toLocaleDateString('es-AR')}
          </div>
        )}
      </td>

      {/* Acciones */}
      <td style={{ ...s.td, whiteSpace: 'nowrap' as const }}>
        {esPendiente && (
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              style={enProceso ? s.btnDis : s.btnCorregir}
              disabled={enProceso}
              onClick={() => onCorregir(p)}
              title="Guardar como artículo válido en la lista"
            >
              {enProceso ? '...' : '✓ Guardar'}
            </button>
            <button
              style={enProceso ? s.btnDis : s.btnDescartar}
              disabled={enProceso}
              onClick={() => onDescartar(p.id)}
              title="Descartar definitivamente"
            >
              ✕
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

// ------------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------------
export function PendientesCorreccion() {
  const {
    pendientes, filtroEstado, setFiltroEstado,
    cargando, error, guardando,
    pendientesCount,
    actualizarCampo, corregir, descartar, recargar,
  } = usePendientes();

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <div>
          <h2 style={s.titulo}>
            Pendientes de Corrección
            {pendientesCount > 0 && (
              <span style={s.countBadge}>{pendientesCount}</span>
            )}
          </h2>
          <p style={s.subtitulo}>
            Artículos que no pudieron importarse automáticamente. Corregí los datos y guardalos en la lista correspondiente.
          </p>
        </div>
        <button style={s.btnRefresh} onClick={recargar}>↻ Actualizar</button>
      </div>

      {/* Filtros de estado */}
      <div style={s.filtrosRow}>
        {ESTADOS.map((e) => (
          <button
            key={String(e.value)}
            style={{ ...s.btnFiltro, ...(filtroEstado === e.value ? s.btnFiltroActivo : {}) }}
            onClick={() => setFiltroEstado(e.value)}
          >
            {e.label}
          </button>
        ))}
      </div>

      {error   && <div style={s.errorBox}>{error}</div>}
      {cargando && <div style={s.hint}>Cargando...</div>}

      {!cargando && pendientes.length === 0 && (
        <div style={s.emptyBox}>
          {filtroEstado === 'pendiente'
            ? '✅ No hay artículos pendientes de corrección.'
            : 'No hay registros para este filtro.'}
        </div>
      )}

      {!cargando && pendientes.length > 0 && (
        <>
          <div style={s.countRow}>{pendientes.length} registro(s)</div>
          <div style={s.tableWrap}>
            <table style={s.tabla}>
              <thead>
                <tr>
                  {['Lista / Archivo', 'Motivo error', 'Código', 'Descripción', 'Precio', 'Color', 'Talle', 'Rubro', 'Estado', 'Acción'].map((h) => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendientes.map((p) => (
                  <FilaPendiente
                    key={p.id}
                    p={p}
                    guardando={guardando}
                    onCampo={(id, campo, valor) =>
                      actualizarCampo(id, campo as Parameters<typeof actualizarCampo>[1], valor as string | number | null)
                    }
                    onCorregir={corregir}
                    onDescartar={descartar}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// ESTILOS
// ------------------------------------------------------------------
const s = {
  wrap:          { padding: '24px', maxWidth: '1400px', margin: '0 auto' } as React.CSSProperties,
  header:        { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' } as React.CSSProperties,
  titulo:        { fontSize: '20px', fontWeight: 600, color: '#1a1a2e', display: 'flex', alignItems: 'center', gap: '10px', margin: 0 } as React.CSSProperties,
  subtitulo:     { fontSize: '13px', color: '#888', marginTop: '4px' } as React.CSSProperties,
  countBadge:    { background: '#e74c3c', color: '#fff', padding: '2px 8px', borderRadius: '10px', fontSize: '13px', fontWeight: 700 } as React.CSSProperties,
  btnRefresh:    { padding: '7px 14px', background: '#fff', border: '1px solid #ccc', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' } as React.CSSProperties,
  filtrosRow:    { display: 'flex', gap: '8px', marginBottom: '14px' } as React.CSSProperties,
  btnFiltro:     { padding: '6px 16px', border: '1px solid #ddd', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '13px', color: '#555' } as React.CSSProperties,
  btnFiltroActivo:{ background: '#1a1a2e', color: '#fff', border: '1px solid #1a1a2e' } as React.CSSProperties,
  errorBox:      { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  hint:          { color: '#888', fontSize: '14px', padding: '20px 0' } as React.CSSProperties,
  emptyBox:      { background: '#f0f9f0', border: '1px solid #d4edda', borderRadius: '8px', padding: '24px', textAlign: 'center' as const, color: '#2d6a4f', fontSize: '14px' },
  countRow:      { fontSize: '12px', color: '#888', marginBottom: '8px' } as React.CSSProperties,
  tableWrap:     { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:         { width: '100%', borderCollapse: 'collapse' as const, fontSize: '12px' },
  th:            { background: '#f5f5f5', padding: '8px 10px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:            { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  trInactiva:    { background: '#fafafa', opacity: 0.75 } as React.CSSProperties,
  td:            { padding: '7px 8px', verticalAlign: 'middle' as const },
  input:         { padding: '4px 7px', border: '1px solid #d0d0d0', borderRadius: '4px', fontSize: '12px', width: '100%' } as React.CSSProperties,
  cod:           { background: '#f0f0f0', padding: '1px 6px', borderRadius: '3px', fontFamily: 'monospace', fontSize: '12px' } as React.CSSProperties,
  badge:         { display: 'inline-block', padding: '2px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: 600 } as React.CSSProperties,
  btnCorregir:   { padding: '4px 10px', background: '#27ae60', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 } as React.CSSProperties,
  btnDescartar:  { padding: '4px 8px', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' } as React.CSSProperties,
  btnDis:        { padding: '4px 10px', background: '#ccc', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'not-allowed', fontSize: '12px' } as React.CSSProperties,
};
