// src/components/ConfiguracionComercial.tsx
import React, { useState } from 'react';
import { useConfiguracion } from '../hooks/useConfiguracion';
import type { ConfiguracionComercial } from '../types';

const TIPOS = ['mayorista', 'revendedora', 'catalogo', 'especial'] as const;

const CONFIG_VACIA: Omit<ConfiguracionComercial, 'id' | 'created_at' | 'updated_at'> & { id?: string } = {
  nombre:                       '',
  tipo:                         'mayorista',
  iva_porcentaje:               0.14,
  descuento_costo_porcentaje:   0.15,
  margen_mayorista_porcentaje:  0.30,
  margen_catalogo_porcentaje:   0.4083,
  margen_revendedora_porcentaje:0.6234,
  multiplicador_local_min:      1.50,
  multiplicador_local_max:      1.80,
  activo:                       false,
};

function PctInput({ label, value, onChange, ayuda }: {
  label: string; value: number;
  onChange: (v: number) => void; ayuda?: string;
}) {
  return (
    <div style={s.campo}>
      <label style={s.label}>{label}</label>
      <div style={s.inputWrap}>
        <input
          style={s.input}
          type="number" step="0.0001" min="0" max="1"
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        />
        <span style={s.pctBadge}>{(value * 100).toFixed(2)}%</span>
      </div>
      {ayuda && <div style={s.ayuda}>{ayuda}</div>}
    </div>
  );
}

type EditandoConfig = Omit<ConfiguracionComercial, 'id' | 'created_at' | 'updated_at'> & { id?: string };

export function ConfiguracionComercialPanel() {
  const { configs, activa, cargando, guardando, error, exito, guardar, activar, eliminar } = useConfiguracion();
  const [editando, setEditando] = useState<EditandoConfig | null>(null);
  const [confirmElim, setConfirmElim] = useState<string | null>(null);

  const abrirNueva = () => setEditando({ ...CONFIG_VACIA });
  const abrirEditar = (c: ConfiguracionComercial) => setEditando({ ...c });
  const cerrar = () => setEditando(null);

  const handleGuardar = async () => {
    if (!editando || !editando.nombre) return;
    await guardar(editando);
    cerrar();
  };

  if (cargando) return <div style={s.center}>Cargando configuración...</div>;

  return (
    <div style={s.wrap}>
      <div style={s.header}>
        <h2 style={s.titulo}>Configuración Comercial</h2>
        <button style={s.btnPrimary} onClick={abrirNueva}>+ Nueva configuración</button>
      </div>

      {error && <div style={s.errorBox}>{error}</div>}
      {exito && <div style={s.exitoBox}>{exito}</div>}

      {/* Configuración activa destacada */}
      {activa && (
        <div style={s.activaBox}>
          <div style={s.activaTit}>✅ Configuración activa: <strong>{activa.nombre}</strong></div>
          <div style={s.activaGrid}>
            <Dato label="IVA"          value={`${(activa.iva_porcentaje * 100).toFixed(0)}%`} />
            <Dato label="Desc. costo"  value={`${(activa.descuento_costo_porcentaje * 100).toFixed(0)}%`} />
            <Dato label="Mayorista"    value={`${(activa.margen_mayorista_porcentaje * 100).toFixed(2)}%`} />
            <Dato label="Catálogo"     value={`${(activa.margen_catalogo_porcentaje * 100).toFixed(2)}%`} />
            <Dato label="Revendedora"  value={`${(activa.margen_revendedora_porcentaje * 100).toFixed(2)}%`} />
            <Dato label="Local min"    value={`×${activa.multiplicador_local_min}`} />
            <Dato label="Local max"    value={`×${activa.multiplicador_local_max}`} />
          </div>
        </div>
      )}

      {/* Lista de configuraciones */}
      <div style={s.tableWrap}>
        <table style={s.tabla}>
          <thead>
            <tr>
              {['Nombre','Tipo','IVA','Desc.','May.','Cat.','Rev.','Estado','Acciones'].map((h) => (
                <th key={h} style={s.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {configs.map((c) => (
              <tr key={c.id} style={{ ...s.tr, ...(c.activo ? s.trActivo : {}) }}>
                <td style={s.td}><strong>{c.nombre}</strong></td>
                <td style={s.td}><span style={s.tipoBadge}>{c.tipo}</span></td>
                <td style={{ ...s.td, ...s.numTd }}>{(c.iva_porcentaje * 100).toFixed(0)}%</td>
                <td style={{ ...s.td, ...s.numTd }}>{(c.descuento_costo_porcentaje * 100).toFixed(0)}%</td>
                <td style={{ ...s.td, ...s.numTd }}>{(c.margen_mayorista_porcentaje * 100).toFixed(1)}%</td>
                <td style={{ ...s.td, ...s.numTd }}>{(c.margen_catalogo_porcentaje * 100).toFixed(1)}%</td>
                <td style={{ ...s.td, ...s.numTd }}>{(c.margen_revendedora_porcentaje * 100).toFixed(1)}%</td>
                <td style={s.td}>
                  {c.activo
                    ? <span style={s.badgeActivo}>Activa</span>
                    : <span style={s.badgeInactivo}>Inactiva</span>}
                </td>
                <td style={s.td}>
                  <div style={s.acciones}>
                    <button style={s.btnSm} onClick={() => abrirEditar(c)}>✏️</button>
                    {!c.activo && (
                      <button style={s.btnSmVerde} onClick={() => activar(c.id)}>✓ Activar</button>
                    )}
                    {!c.activo && (
                      confirmElim === c.id
                        ? <>
                          <button style={s.btnSmRojo} onClick={() => { eliminar(c.id); setConfirmElim(null); }}>Confirmar</button>
                          <button style={s.btnSm} onClick={() => setConfirmElim(null)}>✕</button>
                        </>
                        : <button style={s.btnSm} onClick={() => setConfirmElim(c.id)}>🗑</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {configs.length === 0 && (
              <tr><td colSpan={9} style={{ textAlign: 'center', padding: '24px', color: '#999' }}>
                Sin configuraciones. Creá una nueva.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal de edición */}
      {editando && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <h3 style={s.modalTit}>{editando.id ? 'Editar' : 'Nueva'} configuración</h3>

            <div style={s.formGrid}>
              <div style={{ gridColumn: '1 / -1', ...s.campo }}>
                <label style={s.label}>Nombre</label>
                <input style={s.input} value={editando.nombre}
                  onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
              </div>

              <div style={s.campo}>
                <label style={s.label}>Tipo</label>
                <select style={s.select} value={editando.tipo}
                  onChange={(e) => setEditando({ ...editando, tipo: e.target.value as typeof editando.tipo })}>
                  {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <PctInput label="IVA (%)" value={editando.iva_porcentaje}
                onChange={(v) => setEditando({ ...editando, iva_porcentaje: v })}
                ayuda="Cocot = 14% (0.14)" />

              <PctInput label="Descuento costo (%)" value={editando.descuento_costo_porcentaje}
                onChange={(v) => setEditando({ ...editando, descuento_costo_porcentaje: v })}
                ayuda="Se aplica sobre lista c/IVA" />

              <PctInput label="Margen mayorista (%)" value={editando.margen_mayorista_porcentaje}
                onChange={(v) => setEditando({ ...editando, margen_mayorista_porcentaje: v })}
                ayuda="Sobre precio de venta (Cocot = 30%)" />

              <PctInput label="Margen catálogo (%)" value={editando.margen_catalogo_porcentaje}
                onChange={(v) => setEditando({ ...editando, margen_catalogo_porcentaje: v })}
                ayuda="Cocot = ~40.83%" />

              <PctInput label="Margen revendedora (%)" value={editando.margen_revendedora_porcentaje}
                onChange={(v) => setEditando({ ...editando, margen_revendedora_porcentaje: v })}
                ayuda="Sobre costo neto (Cocot = ~62%)" />

              <div style={s.campo}>
                <label style={s.label}>Multiplicador local mínimo</label>
                <input style={s.input} type="number" step="0.05"
                  value={editando.multiplicador_local_min}
                  onChange={(e) => setEditando({ ...editando, multiplicador_local_min: parseFloat(e.target.value) || 1.5 })} />
              </div>

              <div style={s.campo}>
                <label style={s.label}>Multiplicador local máximo</label>
                <input style={s.input} type="number" step="0.05"
                  value={editando.multiplicador_local_max}
                  onChange={(e) => setEditando({ ...editando, multiplicador_local_max: parseFloat(e.target.value) || 1.8 })} />
              </div>
            </div>

            <div style={s.modalAcciones}>
              <button style={s.btnSecondary} onClick={cerrar}>Cancelar</button>
              <button style={s.btnPrimary} onClick={handleGuardar} disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dato({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: '11px', color: '#777' }}>{label}</div>
      <div style={{ fontSize: '14px', fontWeight: 600, color: '#1a1a2e' }}>{value}</div>
    </div>
  );
}

const s = {
  wrap:         { padding: '24px', maxWidth: '1000px', margin: '0 auto' } as React.CSSProperties,
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' } as React.CSSProperties,
  titulo:       { fontSize: '20px', fontWeight: 600, color: '#1a1a2e', margin: 0 } as React.CSSProperties,
  center:       { padding: '40px', textAlign: 'center' as const, color: '#555' } as React.CSSProperties,
  errorBox:     { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#c0392b', fontSize: '13px' } as React.CSSProperties,
  exitoBox:     { background: '#f0f9f0', border: '1px solid #d4edda', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', color: '#2d6a4f', fontSize: '13px' } as React.CSSProperties,
  activaBox:    { background: '#f0f7ff', border: '1px solid #c8dff7', borderRadius: '8px', padding: '16px', marginBottom: '20px' } as React.CSSProperties,
  activaTit:    { fontSize: '13px', marginBottom: '12px', color: '#333' } as React.CSSProperties,
  activaGrid:   { display: 'flex', gap: '20px', flexWrap: 'wrap' as const },
  tableWrap:    { overflowX: 'auto' as const, border: '1px solid #e0e0e0', borderRadius: '8px' },
  tabla:        { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px' },
  th:           { background: '#f5f5f5', padding: '9px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const },
  tr:           { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  trActivo:     { background: '#f0f7ff' } as React.CSSProperties,
  td:           { padding: '9px 12px', color: '#333', verticalAlign: 'middle' as const },
  numTd:        { textAlign: 'right' as const, fontFamily: 'monospace' } as React.CSSProperties,
  acciones:     { display: 'flex', gap: '6px', alignItems: 'center' } as React.CSSProperties,
  tipoBadge:    { padding: '2px 8px', borderRadius: '10px', fontSize: '11px', background: '#f0f0f0', color: '#555', fontWeight: 600 } as React.CSSProperties,
  badgeActivo:  { padding: '2px 8px', borderRadius: '10px', fontSize: '11px', background: '#e8f5e9', color: '#2e7d32', fontWeight: 600 } as React.CSSProperties,
  badgeInactivo:{ padding: '2px 8px', borderRadius: '10px', fontSize: '11px', background: '#f5f5f5', color: '#999', fontWeight: 600 } as React.CSSProperties,
  btnSm:        { padding: '4px 8px', background: '#f0f0f0', border: '1px solid #ddd', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' } as React.CSSProperties,
  btnSmVerde:   { padding: '4px 8px', background: '#e8f5e9', border: '1px solid #a5d6a7', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', color: '#2e7d32', fontWeight: 600 } as React.CSSProperties,
  btnSmRojo:    { padding: '4px 8px', background: '#e74c3c', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', color: '#fff', fontWeight: 600 } as React.CSSProperties,
  btnPrimary:   { padding: '9px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', fontWeight: 600 } as React.CSSProperties,
  btnSecondary: { padding: '9px 20px', background: '#fff', color: '#333', border: '1px solid #ccc', borderRadius: '6px', fontSize: '13px', cursor: 'pointer' } as React.CSSProperties,
  overlay:      { position: 'fixed' as const, inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal:        { background: '#fff', borderRadius: '10px', padding: '28px', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' as const },
  modalTit:     { fontSize: '17px', fontWeight: 600, marginBottom: '20px', color: '#1a1a2e' } as React.CSSProperties,
  modalAcciones:{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' } as React.CSSProperties,
  formGrid:     { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' } as React.CSSProperties,
  campo:        { display: 'flex', flexDirection: 'column' as const, gap: '4px' },
  label:        { fontSize: '12px', fontWeight: 600, color: '#555' } as React.CSSProperties,
  inputWrap:    { display: 'flex', alignItems: 'center', gap: '6px' } as React.CSSProperties,
  input:        { flex: 1, padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px' } as React.CSSProperties,
  select:       { padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  pctBadge:     { fontSize: '12px', color: '#1E6FD9', fontWeight: 600, minWidth: '44px' } as React.CSSProperties,
  ayuda:        { fontSize: '11px', color: '#888', marginTop: '2px' } as React.CSSProperties,
};
