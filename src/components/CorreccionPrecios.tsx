// src/components/CorreccionPrecios.tsx
// Módulo admin: editar artículos existentes sin reimportar lista.
import React, { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { ListaPrecio } from '../types';

interface ArticuloEditable {
  id: string;
  lista_id: string;
  lista_nombre: string;
  fecha_vigencia: string;
  codigo_original: string;
  codigo_normalizado: string;
  descripcion: string;
  rubro: string | null;
  color: string | null;
  talle: string | null;
  precio_unidad: number | null;
  precio_sugerido: string | null;
  origen_hoja: string | null;
  fue_corregido: boolean;
  fecha_correccion: string | null;
}

interface FormCorreccion {
  precio_lista_nuevo: string;
  precio_sugerido_nuevo: string;
  descripcion_nueva: string;
  rubro_nuevo: string;
  color_nuevo: string;
  talle_nuevo: string;
  motivo: string;
}

export function CorreccionPrecios() {
  const { perfil } = useAuth();

  // Búsqueda
  const [listas,         setListas]         = useState<ListaPrecio[]>([]);
  const [listaFiltro,    setListaFiltro]    = useState('');
  const [queryTexto,     setQueryTexto]     = useState('');
  const [resultados,     setResultados]     = useState<ArticuloEditable[]>([]);
  const [buscando,       setBuscando]       = useState(false);
  const [errorBusqueda,  setErrorBusqueda]  = useState<string | null>(null);

  // Edición
  const [seleccionado,   setSeleccionado]   = useState<ArticuloEditable | null>(null);
  const [form,           setForm]           = useState<FormCorreccion | null>(null);
  const [guardando,      setGuardando]      = useState(false);
  const [errorGuardado,  setErrorGuardado]  = useState<string | null>(null);
  const [confirmando,    setConfirmando]    = useState(false);
  const [exito,          setExito]          = useState(false);

  // Cargar listas vigentes al montar
  useEffect(() => {
    supabase.from('listas_precio').select('id, nombre, fecha_vigencia, tipo, estado')
      .in('estado', ['vigente', 'historica'])
      .order('fecha_vigencia', { ascending: false })
      .then(({ data }) => setListas((data ?? []) as ListaPrecio[]));
  }, []);

  const buscar = useCallback(async () => {
    if (!queryTexto.trim() && !listaFiltro) return;
    setBuscando(true);
    setErrorBusqueda(null);
    setResultados([]);
    setSeleccionado(null);
    setForm(null);
    setExito(false);

    try {
      let q = supabase
        .from('articulos_precio')
        .select(`
          id, lista_id, codigo_original, codigo_normalizado,
          descripcion, rubro, color, talle,
          precio_unidad, precio_sugerido, origen_hoja,
          fue_corregido, fecha_correccion,
          listas_precio!inner ( nombre, fecha_vigencia, estado )
        `)
        .in('listas_precio.estado', ['vigente', 'historica'])
        .limit(80);

      if (listaFiltro) q = q.eq('lista_id', listaFiltro);

      const txt = queryTexto.trim();
      if (txt) {
        // Buscar por código exacto primero, luego descripción
        const esNumero = /^\d+([.,]\d+)?$/.test(txt);
        if (esNumero) {
          q = q.eq('codigo_normalizado', txt.replace(',', '.'));
        } else {
          q = q.ilike('descripcion', `%${txt}%`);
        }
      }

      const { data, error } = await q;
      if (error) throw error;

      const rows = (data ?? []).map((row: Record<string, unknown>) => {
        const lista = row.listas_precio as Record<string, unknown>;
        return {
          ...row,
          lista_nombre:    lista.nombre,
          fecha_vigencia:  lista.fecha_vigencia,
        } as ArticuloEditable;
      });

      setResultados(rows);
      if (rows.length === 0) setErrorBusqueda('Sin resultados para esa búsqueda.');
    } catch (e) {
      setErrorBusqueda(e instanceof Error ? e.message : 'Error al buscar.');
    } finally {
      setBuscando(false);
    }
  }, [queryTexto, listaFiltro]);

  const seleccionar = (art: ArticuloEditable) => {
    setSeleccionado(art);
    setForm({
      precio_lista_nuevo:    String(art.precio_unidad ?? ''),
      precio_sugerido_nuevo: art.precio_sugerido ?? '',
      descripcion_nueva:     art.descripcion,
      rubro_nuevo:           art.rubro ?? '',
      color_nuevo:           art.color ?? '',
      talle_nuevo:           art.talle ?? '',
      motivo:                '',
    });
    setErrorGuardado(null);
    setConfirmando(false);
    setExito(false);
  };

  const validar = (): string | null => {
    if (!form) return 'Sin formulario.';
    const precio = parseFloat(form.precio_lista_nuevo);
    if (isNaN(precio) || precio <= 0) return 'El precio nuevo debe ser mayor a 0.';
    if (!form.motivo.trim()) return 'El motivo de corrección es obligatorio.';
    if (!form.descripcion_nueva.trim()) return 'La descripción no puede quedar vacía.';
    return null;
  };

  const guardar = async () => {
    if (!seleccionado || !form || !perfil) return;
    const err = validar();
    if (err) { setErrorGuardado(err); return; }

    setGuardando(true);
    setErrorGuardado(null);

    try {
      const precioNuevo = parseFloat(form.precio_lista_nuevo);

      // 1. Actualizar articulos_precio
      const { error: updErr } = await supabase
        .from('articulos_precio')
        .update({
          precio_unidad:    precioNuevo,
          precio_sugerido:  form.precio_sugerido_nuevo || null,
          descripcion:      form.descripcion_nueva.trim(),
          rubro:            form.rubro_nuevo.trim()  || null,
          color:            form.color_nuevo.trim()  || null,
          talle:            form.talle_nuevo.trim()  || null,
          fue_corregido:    true,
          fecha_correccion: new Date().toISOString(),
          estado_articulo:  'corregido',
        })
        .eq('id', seleccionado.id);

      if (updErr) throw updErr;

      // 2. Insertar en correcciones_precio (auditoría)
      const { error: audErr } = await supabase
        .from('correcciones_precio')
        .insert({
          articulo_id:              seleccionado.id,
          lista_id:                 seleccionado.lista_id,
          codigo:                   seleccionado.codigo_normalizado,
          precio_lista_anterior:    seleccionado.precio_unidad,
          precio_lista_nuevo:       precioNuevo,
          precio_sugerido_anterior: seleccionado.precio_sugerido,
          precio_sugerido_nuevo:    form.precio_sugerido_nuevo || null,
          descripcion_anterior:     seleccionado.descripcion,
          descripcion_nueva:        form.descripcion_nueva.trim(),
          color_anterior:           seleccionado.color,
          color_nuevo:              form.color_nuevo.trim() || null,
          talle_anterior:           seleccionado.talle,
          talle_nuevo:              form.talle_nuevo.trim() || null,
          rubro_anterior:           seleccionado.rubro,
          rubro_nuevo:              form.rubro_nuevo.trim() || null,
          motivo:                   form.motivo.trim(),
          usuario_id:               perfil.id,
          usuario_email:            perfil.email,
        });

      if (audErr) throw audErr;

      // 3. Actualizar el estado local
      setResultados(prev => prev.map(r =>
        r.id === seleccionado.id
          ? { ...r, precio_unidad: precioNuevo, fue_corregido: true, fecha_correccion: new Date().toISOString() }
          : r
      ));
      setExito(true);
      setConfirmando(false);
      setSeleccionado(null);
      setForm(null);
    } catch (e) {
      setErrorGuardado(e instanceof Error ? e.message : 'Error al guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const f = (campo: keyof FormCorreccion) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => prev ? { ...prev, [campo]: e.target.value } : prev);

  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Corrección de Precios</h2>
      <p style={s.subtit}>
        Editá artículos ya importados sin crear nueva lista. Cada cambio queda registrado en auditoría.
      </p>

      {/* ── BUSCADOR ── */}
      <div style={s.buscadorBox}>
        <div style={s.buscadorFila}>
          <select
            style={s.select}
            value={listaFiltro}
            onChange={e => { setListaFiltro(e.target.value); setResultados([]); }}
          >
            <option value="">Todas las listas</option>
            {listas.map(l => (
              <option key={l.id} value={l.id}>
                {l.nombre} — {l.fecha_vigencia} [{l.estado}]
              </option>
            ))}
          </select>
          <input
            style={s.input}
            placeholder="Código o descripción..."
            value={queryTexto}
            onChange={e => setQueryTexto(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && buscar()}
          />
          <button style={s.btnBuscar} onClick={buscar} disabled={buscando}>
            {buscando ? 'Buscando...' : 'Buscar'}
          </button>
        </div>
      </div>

      {errorBusqueda && <div style={s.errorBox}>{errorBusqueda}</div>}
      {exito && <div style={s.exitoBox}>✓ Corrección guardada correctamente. Consulta Rápida ya refleja el nuevo precio.</div>}

      {/* ── RESULTADOS ── */}
      {resultados.length > 0 && (
        <div style={s.tablaWrap}>
          <div style={s.tablaHeader}>{resultados.length} artículo(s) encontrado(s) — hacé clic para editar</div>
          <table style={s.tabla}>
            <thead>
              <tr>
                {['Código', 'Descripción', 'Rubro', 'Color', 'Talle', 'Precio lista', 'Lista', 'Estado'].map(h => (
                  <th key={h} style={s.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.map(art => (
                <tr
                  key={art.id}
                  style={{ ...s.tr, ...(seleccionado?.id === art.id ? s.trActivo : {}) }}
                  onClick={() => seleccionar(art)}
                >
                  <td style={s.td}><code style={s.cod}>{art.codigo_normalizado}</code></td>
                  <td style={s.td}>{art.descripcion}</td>
                  <td style={s.td}>{art.rubro ?? '—'}</td>
                  <td style={s.td}>{art.color ?? '—'}</td>
                  <td style={s.td}>{art.talle ?? '—'}</td>
                  <td style={{ ...s.td, fontWeight: 600 }}>
                    ${art.precio_unidad?.toLocaleString('es-AR') ?? '—'}
                  </td>
                  <td style={s.td}>{art.lista_nombre}</td>
                  <td style={s.td}>
                    {art.fue_corregido
                      ? <span style={s.badgeCorr}>corregido</span>
                      : <span style={s.badgeOk}>original</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── FORMULARIO DE EDICIÓN ── */}
      {seleccionado && form && (
        <div style={s.formBox}>
          <h3 style={s.formTit}>
            Editando: <code style={s.cod}>{seleccionado.codigo_normalizado}</code> — {seleccionado.descripcion}
          </h3>
          <div style={s.formGrid}>
            <div style={s.campo}>
              <label style={s.label}>Precio lista actual</label>
              <div style={s.valorActual}>${seleccionado.precio_unidad?.toLocaleString('es-AR') ?? '—'}</div>
            </div>
            <div style={s.campo}>
              <label style={s.label}>Precio lista nuevo *</label>
              <input style={s.input} type="number" min="0" step="0.01"
                value={form.precio_lista_nuevo} onChange={f('precio_lista_nuevo')} />
            </div>
            <div style={s.campo}>
              <label style={s.label}>Precio sugerido Cocot actual</label>
              <div style={s.valorActual}>{seleccionado.precio_sugerido ?? '—'}</div>
            </div>
            <div style={s.campo}>
              <label style={s.label}>Precio sugerido Cocot nuevo</label>
              <input style={s.input} type="text"
                value={form.precio_sugerido_nuevo} onChange={f('precio_sugerido_nuevo')} />
            </div>
            <div style={{ ...s.campo, gridColumn: '1 / -1' }}>
              <label style={s.label}>Descripción *</label>
              <input style={s.input} type="text"
                value={form.descripcion_nueva} onChange={f('descripcion_nueva')} />
            </div>
            <div style={s.campo}>
              <label style={s.label}>Rubro / Familia</label>
              <input style={s.input} type="text"
                value={form.rubro_nuevo} onChange={f('rubro_nuevo')} />
            </div>
            <div style={s.campo}>
              <label style={s.label}>Color</label>
              <input style={s.input} type="text"
                value={form.color_nuevo} onChange={f('color_nuevo')} />
            </div>
            <div style={s.campo}>
              <label style={s.label}>Talle</label>
              <input style={s.input} type="text"
                value={form.talle_nuevo} onChange={f('talle_nuevo')} />
            </div>
            <div style={{ ...s.campo, gridColumn: '1 / -1' }}>
              <label style={s.label}>Motivo de corrección *</label>
              <textarea style={s.textarea} rows={2}
                value={form.motivo} onChange={f('motivo')}
                placeholder="Ej: precio cargado incorrectamente, error tipográfico, etc." />
            </div>
          </div>

          {errorGuardado && <div style={s.errorBox}>{errorGuardado}</div>}

          {!confirmando ? (
            <div style={s.botonesRow}>
              <button style={s.btnGuardar}
                onClick={() => { const e = validar(); e ? setErrorGuardado(e) : setConfirmando(true); }}>
                Guardar corrección
              </button>
              <button style={s.btnCancelar} onClick={() => { setSeleccionado(null); setForm(null); }}>
                Cancelar
              </button>
            </div>
          ) : (
            <div style={s.confirmBox}>
              <strong>¿Confirmás la corrección?</strong>
              <div style={s.confirmDetalle}>
                Precio: ${seleccionado.precio_unidad?.toLocaleString('es-AR')} → ${parseFloat(form.precio_lista_nuevo).toLocaleString('es-AR')}
                {form.descripcion_nueva !== seleccionado.descripcion && (
                  <span> | Descripción modificada</span>
                )}
              </div>
              <div style={s.botonesRow}>
                <button style={s.btnGuardar} onClick={guardar} disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Confirmar'}
                </button>
                <button style={s.btnCancelar} onClick={() => setConfirmando(false)}>
                  Volver
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const s = {
  wrap:          { padding: '24px', maxWidth: '1100px', fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  titulo:        { fontSize: '20px', fontWeight: 700, color: '#1a1a2e', margin: '0 0 4px' } as React.CSSProperties,
  subtit:        { fontSize: '13px', color: '#666', margin: '0 0 20px' } as React.CSSProperties,
  buscadorBox:   { background: '#f8f9fa', border: '1px solid #e0e0e0', borderRadius: '10px', padding: '16px', marginBottom: '16px' } as React.CSSProperties,
  buscadorFila:  { display: 'flex', gap: '10px', flexWrap: 'wrap' as const },
  select:        { flex: '0 0 280px', padding: '8px 10px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  input:         { flex: 1, minWidth: '160px', padding: '8px 10px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '13px' } as React.CSSProperties,
  btnBuscar:     { padding: '8px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' as const } as React.CSSProperties,
  errorBox:      { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '8px', padding: '10px 14px', color: '#c0392b', fontSize: '13px', marginBottom: '12px' } as React.CSSProperties,
  exitoBox:      { background: '#e8f5e9', border: '1px solid #a5d6a7', borderRadius: '8px', padding: '10px 14px', color: '#2e7d32', fontSize: '13px', marginBottom: '12px' } as React.CSSProperties,
  tablaWrap:     { marginBottom: '20px', overflowX: 'auto' as const } as React.CSSProperties,
  tablaHeader:   { fontSize: '12px', color: '#888', marginBottom: '6px' } as React.CSSProperties,
  tabla:         { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px', background: '#fff', border: '1px solid #e8eaf0', borderRadius: '8px', overflow: 'hidden' } as React.CSSProperties,
  th:            { background: '#f5f5f5', padding: '8px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0', whiteSpace: 'nowrap' as const } as React.CSSProperties,
  tr:            { borderBottom: '1px solid #f0f0f0', cursor: 'pointer' } as React.CSSProperties,
  trActivo:      { background: '#e8f0fc' } as React.CSSProperties,
  td:            { padding: '8px 12px', color: '#333' } as React.CSSProperties,
  cod:           { fontFamily: 'monospace', fontSize: '12px', background: '#f0f0f0', padding: '1px 5px', borderRadius: '3px' } as React.CSSProperties,
  badgeCorr:     { background: '#fff3e0', color: '#e65100', fontSize: '11px', fontWeight: 600, padding: '2px 7px', borderRadius: '8px' } as React.CSSProperties,
  badgeOk:       { background: '#e8f5e9', color: '#2e7d32', fontSize: '11px', fontWeight: 600, padding: '2px 7px', borderRadius: '8px' } as React.CSSProperties,
  formBox:       { background: '#fff', border: '1px solid #dce3f0', borderRadius: '10px', padding: '20px', marginTop: '8px' } as React.CSSProperties,
  formTit:       { fontSize: '14px', fontWeight: 600, color: '#1a1a2e', margin: '0 0 16px' } as React.CSSProperties,
  formGrid:      { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 20px', marginBottom: '16px' } as React.CSSProperties,
  campo:         { display: 'flex', flexDirection: 'column' as const, gap: '4px' } as React.CSSProperties,
  label:         { fontSize: '11px', fontWeight: 600, color: '#555', textTransform: 'uppercase' as const, letterSpacing: '0.03em' } as React.CSSProperties,
  valorActual:   { fontSize: '13px', color: '#888', padding: '8px 10px', background: '#f5f5f5', borderRadius: '6px', border: '1px solid #eee' } as React.CSSProperties,
  textarea:      { padding: '8px 10px', border: '1px solid #ddd', borderRadius: '6px', fontSize: '13px', resize: 'vertical' as const, fontFamily: 'system-ui, sans-serif' } as React.CSSProperties,
  botonesRow:    { display: 'flex', gap: '10px', marginTop: '8px' } as React.CSSProperties,
  btnGuardar:    { padding: '9px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' } as React.CSSProperties,
  btnCancelar:   { padding: '9px 20px', background: '#f0f0f0', color: '#555', border: 'none', borderRadius: '7px', fontSize: '13px', cursor: 'pointer' } as React.CSSProperties,
  confirmBox:    { background: '#fffbea', border: '1px solid #ffe082', borderRadius: '8px', padding: '14px 16px', marginTop: '8px' } as React.CSSProperties,
  confirmDetalle:{ fontSize: '13px', color: '#555', margin: '6px 0 12px' } as React.CSSProperties,
};
