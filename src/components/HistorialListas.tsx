// src/components/HistorialListas.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHistorial } from '../hooks/useHistorial';
import { useAuth } from '../contexts/AuthContext';
import type { ListaTipo, ListaEstado } from '../types';

const TIPO_OPTS: Array<{ value: ListaTipo | ''; label: string }> = [
  { value: '',           label: 'Todos los tipos'  },
  { value: 'normal',     label: 'Normal'            },
  { value: 'especial',   label: 'Especial'          },
  { value: 'mayorista',  label: 'Mayorista'         },
  { value: 'oportunidad',label: 'Oportunidad'       },
];

const ESTADO_OPTS: Array<{ value: ListaEstado | ''; label: string }> = [
  { value: '',          label: 'Todos los estados' },
  { value: 'vigente',   label: 'Vigente'           },
  { value: 'historica', label: 'Histórica'         },
  { value: 'anulada',   label: 'Anulada'           },
];

function EstadoBadge({ estado }: { estado: ListaEstado }) {
  const colores: Record<ListaEstado, React.CSSProperties> = {
    vigente:   { background: '#e8f5e9', color: '#2e7d32' },
    historica: { background: '#fff8e1', color: '#f57f17' },
    anulada:   { background: '#fce4ec', color: '#b71c1c' },
  };
  return (
    <span style={{ ...s.badge, ...colores[estado] }}>{estado}</span>
  );
}

function TipoBadge({ tipo }: { tipo: ListaTipo }) {
  const colores: Record<ListaTipo, React.CSSProperties> = {
    normal:     { background: '#e3f2fd', color: '#1565c0' },
    especial:   { background: '#fff3e0', color: '#e65100' },
    mayorista:  { background: '#f3e5f5', color: '#6a1b9a' },
    oportunidad:{ background: '#e8f5e9', color: '#2e7d32' },
  };
  return (
    <span style={{ ...s.badge, ...colores[tipo] }}>{tipo}</span>
  );
}

export function HistorialListas() {
  const { listas, cargando, error, filtros, setFiltros, anular, recargar } = useHistorial();
  const { esAdmin }  = useAuth();
  const navigate     = useNavigate();
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);

  const handleAnular = async (id: string) => {
    await anular(id);
    setConfirmandoId(null);
  };

  if (cargando) return <div style={s.center}>Cargando historial...</div>;
  if (error)    return <div style={{ ...s.center, color: '#c0392b' }}>{error}</div>;

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <h2 style={s.titulo}>Historial de Listas</h2>
        <button style={s.btnSmall} onClick={recargar}>↻ Actualizar</button>
      </div>

      {/* Filtros */}
      <div style={s.filtrosRow}>
        <input
          style={s.inputFiltro}
          placeholder="Buscar por nombre..."
          value={filtros.busqueda}
          onChange={(e) => setFiltros({ ...filtros, busqueda: e.target.value })}
        />
        <select
          style={s.selectFiltro}
          value={filtros.tipo}
          onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value as ListaTipo | '' })}
        >
          {TIPO_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select
          style={s.selectFiltro}
          value={filtros.estado}
          onChange={(e) => setFiltros({ ...filtros, estado: e.target.value as ListaEstado | '' })}
        >
          {ESTADO_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input
          style={s.inputFiltro}
          placeholder="Proveedor..."
          value={filtros.proveedor}
          onChange={(e) => setFiltros({ ...filtros, proveedor: e.target.value })}
        />
      </div>

      <div style={s.count}>{listas.length} lista(s) encontrada(s)</div>

      <div style={s.tableWrap}>
        <table style={s.tabla}>
          <thead>
            <tr>
              {['Nombre', 'Tipo', 'Estado', 'Vigencia', 'Fecha carga', 'Proveedor', 'Acciones'].map((h) => (
                <th key={h} style={s.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {listas.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ ...s.td, textAlign: 'center', color: '#999', padding: '32px' }}>
                  No se encontraron listas con los filtros aplicados.
                </td>
              </tr>
            ) : listas.map((l) => (
              <tr key={l.id} style={s.tr}>
                <td style={s.td}>
                  <div style={{ fontWeight: 500 }}>{l.nombre}</div>
                  {l.archivo_origen && (
                    <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>{l.archivo_origen}</div>
                  )}
                </td>
                <td style={s.td}><TipoBadge  tipo={l.tipo}     /></td>
                <td style={s.td}><EstadoBadge estado={l.estado} /></td>
                <td style={s.td}>{l.fecha_vigencia}</td>
                <td style={s.td}>{new Date(l.fecha_carga).toLocaleDateString('es-AR')}</td>
                <td style={s.td}>{l.proveedor}</td>
                <td style={s.td}>
                  <div style={s.acciones}>
                    <button
                      style={s.btnAccion}
                      onClick={() => navigate(`/comparativo?listaA=${l.id}`)}
                      title="Comparar"
                    >📊</button>

                    {esAdmin && l.estado !== 'anulada' && (
                      confirmandoId === l.id ? (
                        <>
                          <button style={s.btnPeligro} onClick={() => handleAnular(l.id)}>Confirmar</button>
                          <button style={s.btnAccion}  onClick={() => setConfirmandoId(null)}>Cancelar</button>
                        </>
                      ) : (
                        <button
                          style={s.btnAccion}
                          onClick={() => setConfirmandoId(l.id)}
                          title="Anular lista"
                        >🗑</button>
                      )
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const s = {
  wrap:         { padding: '24px', maxWidth: '1100px', margin: '0 auto' } as React.CSSProperties,
  header:       { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' } as React.CSSProperties,
  titulo:       { fontSize: '20px', fontWeight: 600, color: '#1a1a2e', margin: 0 } as React.CSSProperties,
  center:       { padding: '40px', textAlign: 'center' as const, color: '#555' },
  filtrosRow:   { display: 'flex', gap: '10px', flexWrap: 'wrap' as const, marginBottom: '12px' },
  inputFiltro:  { padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', minWidth: '160px' } as React.CSSProperties,
  selectFiltro: { padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  count:        { fontSize: '12px', color: '#888', marginBottom: '8px' } as React.CSSProperties,
  tableWrap:    { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:        { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px' },
  th:           { background: '#f5f5f5', padding: '10px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0' },
  tr:           { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  td:           { padding: '10px 12px', color: '#333', verticalAlign: 'middle' as const },
  badge:        { display: 'inline-block', padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 600 } as React.CSSProperties,
  acciones:     { display: 'flex', gap: '6px', alignItems: 'center' } as React.CSSProperties,
  btnAccion:    { padding: '4px 8px', background: '#f0f0f0', border: '1px solid #ddd', borderRadius: '4px', cursor: 'pointer', fontSize: '13px' } as React.CSSProperties,
  btnPeligro:   { padding: '4px 8px', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 } as React.CSSProperties,
  btnSmall:     { padding: '6px 14px', background: '#fff', border: '1px solid #ccc', borderRadius: '5px', fontSize: '13px', cursor: 'pointer' } as React.CSSProperties,
};
