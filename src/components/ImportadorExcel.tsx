// src/components/ImportadorExcel.tsx
// Importador múltiple: varios archivos → una lista mensual unificada.

import React, { useRef, useCallback, useState } from 'react';
import { useImportacion } from '../hooks/useImportacion';
import type { ResultadoImportacion, ArticuloConError } from '../types/importador';

const TIPOS = ['normal', 'especial', 'oportunidad'] as const;
const ANIOS = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 1 + i);

// ------------------------------------------------------------------
// Sub-componentes
// ------------------------------------------------------------------

function ResumenArchivo({ r }: { r: ResultadoImportacion }) {
  const [abierto, setAbierto] = useState(false);
  const ok = r.estadisticas.filas_validas;
  const err = r.estadisticas.filas_con_error;
  const ign = r.estadisticas.filas_ignoradas;
  const tieneCrit = r.errores_criticos.length > 0;

  return (
    <div style={{ ...sa.archivoCard, ...(tieneCrit ? sa.archivoCardError : {}) }}>
      <div style={sa.archivoHeader} onClick={() => setAbierto(!abierto)}>
        <div style={sa.archivoNombre}>
          {tieneCrit ? '❌' : '✅'} {r.archivo_nombre}
          <span style={sa.familiaBadge}>{r.familia_detectada}</span>
        </div>
        <div style={sa.archivoStats}>
          <span style={sa.statOk}>{ok} válidos</span>
          {err > 0 && <span style={sa.statErr}>{err} errores</span>}
          <span style={sa.statIgn}>{ign} ignoradas</span>
          <span style={sa.toggle}>{abierto ? '▲' : '▼'}</span>
        </div>
      </div>

      {abierto && (
        <div style={sa.archivoDetalle}>
          {r.estadisticas.rubros_detectados.length > 0 && (
            <div style={sa.rubrosRow}>
              <strong>Rubros:</strong> {r.estadisticas.rubros_detectados.join(' · ')}
            </div>
          )}
          {r.errores_criticos.map((e, i) => (
            <div key={i} style={sa.errLine}>⚠️ {e}</div>
          ))}
          {r.advertencias.map((w, i) => (
            <div key={i} style={sa.warnLine}>ℹ️ {w}</div>
          ))}
          {/* Mini tabla con primeros 5 artículos */}
          {r.vista_previa.slice(0, 5).map((f, i) => (
            <div key={i} style={sa.filaPrev}>
              <code style={sa.cod}>{f.codigo_original}</code>
              <span style={sa.desc}>{f.descripcion}</span>
              {f.precio_unidad != null && (
                <span style={sa.precio}>${f.precio_unidad.toLocaleString('es-AR')}</span>
              )}
            </div>
          ))}
          {r.vista_previa.length > 5 && (
            <div style={{ color: '#888', fontSize: '11px', marginTop: '4px' }}>
              + {r.estadisticas.filas_validas - 5} artículos más...
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Componente principal
// ------------------------------------------------------------------


// ------------------------------------------------------------------
// Panel de artículos con error — edición manual
// ------------------------------------------------------------------
function PanelErrores({ errores, onChange }: {
  errores: ArticuloConError[];
  onChange: (actualizado: ArticuloConError[]) => void;
}) {
  const actualizar = (idx: number, campo: keyof ArticuloConError, valor: unknown) => {
    const copia = [...errores];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (copia[idx] as any)[campo] = valor;
    onChange(copia);
  };

  const aprobados = errores.filter(e => e.aprobado_manualmente).length;

  return (
    <div style={pe.wrap}>
      <div style={pe.header}>
        <strong>Registros con error — revisión manual</strong>
        {aprobados > 0 && (
          <span style={pe.badge}>{aprobados} aprobado(s)</span>
        )}
      </div>
      <div style={{ overflowX: 'auto' as const }}>
        <table style={pe.tabla}>
          <thead>
            <tr>
              {['Archivo','Fila','Motivo','Código','Descripción','Precio unidad','Color','Talle','Rubro','Acción'].map(h => (
                <th key={h} style={pe.th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {errores.map((err, i) => (
              <tr key={i} style={{ ...pe.tr, ...(err.aprobado_manualmente ? pe.trAprobada : {}) }}>
                <td style={pe.td}><span style={{ fontSize: '11px', color: '#666' }}>{err.archivo_origen.split(/[\/]/).pop()}</span></td>
                <td style={{ ...pe.td, textAlign: 'center' as const }}>{err.fila_original + 1}</td>
                <td style={{ ...pe.td, color: '#c0392b', fontSize: '11px' }}>{err.motivo_error}</td>
                <td style={pe.td}>
                  <input style={pe.input}
                    value={err.codigo_corregido ?? err.codigo_detectado}
                    onChange={e => actualizar(i, 'codigo_corregido', e.target.value)} />
                </td>
                <td style={pe.td}>
                  <input style={{ ...pe.input, minWidth: '180px' }}
                    value={err.descripcion_corregida ?? err.descripcion_detectada}
                    onChange={e => actualizar(i, 'descripcion_corregida', e.target.value)} />
                </td>
                <td style={pe.td}>
                  <input style={{ ...pe.input, maxWidth: '90px' }} type="number"
                    value={err.precio_unidad_corregido ?? err.precio_detectado}
                    onChange={e => actualizar(i, 'precio_unidad_corregido', parseFloat(e.target.value) || undefined)} />
                </td>
                <td style={pe.td}>
                  <input style={{ ...pe.input, maxWidth: '70px' }}
                    placeholder="Color"
                    defaultValue=""
                    onChange={() => actualizar(i, 'codigo_corregido', err.codigo_corregido ?? err.codigo_detectado)} />
                </td>
                <td style={pe.td}>
                  <input style={{ ...pe.input, maxWidth: '70px' }}
                    placeholder="Talle"
                    defaultValue=""
                    onChange={() => {}} />
                </td>
                <td style={pe.td}>
                  <input style={{ ...pe.input, maxWidth: '100px' }}
                    placeholder="Rubro"
                    defaultValue=""
                    onChange={() => {}} />
                </td>
                <td style={{ ...pe.td, whiteSpace: 'nowrap' as const }}>
                  {!err.aprobado_manualmente ? (
                    <button style={pe.btnAprobar}
                      onClick={() => actualizar(i, 'aprobado_manualmente', true)}>
                      ✓ Aprobar
                    </button>
                  ) : (
                    <button style={pe.btnDescartar}
                      onClick={() => actualizar(i, 'aprobado_manualmente', false)}>
                      ✕ Quitar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const pe = {
  wrap:       { border: '1px solid #f5c6cb', borderRadius: '8px', overflow: 'hidden', fontSize: '12px' } as React.CSSProperties,
  header:     { background: '#fdecea', padding: '8px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 600, color: '#c0392b' } as React.CSSProperties,
  badge:      { background: '#27ae60', color: '#fff', padding: '2px 8px', borderRadius: '10px', fontSize: '11px' } as React.CSSProperties,
  tabla:      { width: '100%', borderCollapse: 'collapse' as const },
  th:         { background: '#fff5f5', padding: '6px 8px', textAlign: 'left' as const, fontWeight: 600, color: '#555', borderBottom: '1px solid #f0c0c0', whiteSpace: 'nowrap' as const },
  tr:         { borderBottom: '1px solid #fdecea' } as React.CSSProperties,
  trAprobada: { background: '#f0fff4' } as React.CSSProperties,
  td:         { padding: '5px 8px', verticalAlign: 'middle' as const },
  input:      { padding: '3px 6px', border: '1px solid #ddd', borderRadius: '3px', fontSize: '12px', width: '100%', minWidth: '60px' } as React.CSSProperties,
  btnAprobar: { padding: '3px 8px', background: '#27ae60', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 } as React.CSSProperties,
  btnDescartar:{ padding: '3px 8px', background: '#e74c3c', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px' } as React.CSSProperties,
};

export function ImportadorExcel() {
  const {
    mes, setMes, anio, setAnio,
    version, setVersion,
    esListaVieja,
    proveedor, setProveedor,
    tipoLista, setTipoLista,
    observaciones, setObservaciones,
    etapa, resultadoMulti, respuesta,
    mensajeError, advertenciaExistente,
    procesarArchivos, confirmar, reiniciar,
    MESES,
  } = useImportacion();

  // Estado local para panel de errores
  const [erroresEditados, setErroresEditados] = useState<ArticuloConError[]>([]);
  const [mostrarErrores,  setMostrarErrores]  = useState(false);

  const inputRef    = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const manejarArchivos = useCallback((archivos: FileList | null) => {
    if (!archivos || archivos.length === 0) return;
    const validos = Array.from(archivos).filter(
      (f) => f.name.match(/\.(xls|xlsx)$/i)
    );
    if (validos.length === 0) {
      alert('Solo se aceptan archivos .xls o .xlsx');
      return;
    }
    procesarArchivos(validos);
  }, [procesarArchivos]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    manejarArchivos(e.dataTransfer.files);
  }, [manejarArchivos]);

  // ── Pantalla de éxito ──
  if (etapa === 'ok' && respuesta) {
    return (
      <div style={s.wrap}>
        <div style={s.okBox}>
          <div style={s.okIcon}>✅</div>
          <h3 style={s.okTit}>Lista mensual guardada correctamente</h3>
          <p>Se importaron <strong>{respuesta.articulos_insertados}</strong> artículos.</p>
          {(respuesta.listas_marcadas_historicas ?? 0) > 0 && (
            <p style={{ color: '#666', fontSize: '13px' }}>
              {respuesta.listas_marcadas_historicas} lista(s) anterior(es) marcada(s) como históricas.
            </p>
          )}
          {(respuesta.pendientes_guardados ?? 0) > 0 && (
            <p style={{ color: '#856404', fontSize: '13px', background: '#fff8e1', padding: '8px 12px', borderRadius: '6px', marginTop: '8px' }}>
              ⚠️ {respuesta.pendientes_guardados} artículo(s) con error guardados en "Pendientes de corrección".
              Podés corregirlos desde el menú.
            </p>
          )}
          <button style={s.btnPrimary} onClick={reiniciar}>Importar nueva lista</button>
        </div>
      </div>
    );
  }

  // ── Pantalla de confirmación / resumen ──
  if ((etapa === 'previa' || etapa === 'guardando') && resultadoMulti) {
    const r = resultadoMulti.resumen;
    const puedeConfirmar = !r.errores_criticos && r.total_articulos_validos > 0;

    return (
      <div style={s.wrap}>
        <h2 style={s.titulo}>Resumen de importación</h2>

        {/* Encabezado de la lista que se va a crear */}
        <div style={s.listaHeader}>
          <span style={s.listaNombre}>
            Lista {proveedor} {MESES[mes - 1]} {anio}
          </span>
          <span style={s.listaTipo}>{tipoLista}</span>
        </div>

        {/* Resumen total */}
        <div style={s.statsGrid}>
          <StatBox label="Archivos"     value={r.total_archivos}          />
          <StatBox label="Artículos OK" value={r.total_articulos_validos} color="#27ae60" />
          <StatBox label="Con error"    value={r.total_articulos_error}   color={r.total_articulos_error > 0 ? '#e74c3c' : undefined} />
          <StatBox label="Ignoradas"    value={r.total_ignoradas}         color="#95a5a6" />
          <StatBox label="Familias"     value={r.familias.length}         />
          <StatBox label="Duplicados"   value={r.codigos_duplicados.length} color={r.codigos_duplicados.length > 0 ? '#e67e22' : undefined} />
        </div>

        {/* Familias detectadas */}
        <div style={s.familiasRow}>
          <strong style={{ fontSize: '12px', color: '#555' }}>Familias detectadas:</strong>
          {r.familias.map((f) => <span key={f} style={s.famBadge}>{f}</span>)}
        </div>

        {/* Avisos */}
        {advertenciaExistente && (
          <div style={s.warnBox}>⚠️ {advertenciaExistente}</div>
        )}
        {r.codigos_duplicados.length > 0 && (
          <div style={s.warnBox}>
            ⚠️ {r.codigos_duplicados.length} código(s) aparecen en más de un archivo:{' '}
            <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
              {r.codigos_duplicados.slice(0, 10).join(', ')}
              {r.codigos_duplicados.length > 10 ? '...' : ''}
            </span>
          </div>
        )}
        {r.errores_criticos && (
          <div style={s.errorBox}>
            ❌ Hay archivos con errores críticos. Corregí los errores antes de importar.
          </div>
        )}

        {/* Resumen por archivo */}
        <h3 style={s.secTit}>Detalle por archivo</h3>
        <div style={s.archivosLista}>
          {resultadoMulti.archivos.map((arch, i) => (
            <ResumenArchivo key={i} r={arch} />
          ))}
        </div>


        {/* Aviso si es lista vieja */}
        {esListaVieja && (
          <div style={{ background: '#fff3cd', border: '1px solid #ffc107', borderRadius: '6px', padding: '10px 14px', marginBottom: '12px', fontSize: '13px', color: '#856404' }}>
            ⚠️ <strong>La fecha de esta lista ({MESES[mes - 1]} {anio}) es anterior a la lista vigente.</strong>
            <br />Se guardará como histórica y NO reemplazará la lista actual.
          </div>
        )}

        {/* Panel de artículos con error */}
        {resultadoMulti && resultadoMulti.resumen.articulos_con_error.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <button
              style={{ padding: '6px 14px', background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', color: '#c0392b', fontWeight: 600, marginBottom: '8px' }}
              onClick={() => setMostrarErrores(!mostrarErrores)}
            >
              ⚠️ {resultadoMulti.resumen.articulos_con_error.length} registros con error — {mostrarErrores ? 'Ocultar' : 'Ver y corregir'}
            </button>
            {mostrarErrores && (
              <PanelErrores
                errores={erroresEditados.length > 0 ? erroresEditados : resultadoMulti.resumen.articulos_con_error}
                onChange={setErroresEditados}
              />
            )}
          </div>
        )}

        <div style={s.acciones}>
          <button style={s.btnSecondary} onClick={reiniciar} disabled={etapa === 'guardando'}>
            ← Volver a seleccionar
          </button>
          <button
            style={puedeConfirmar ? s.btnPrimary : s.btnDisabled}
            disabled={!puedeConfirmar || etapa === 'guardando'}
            onClick={confirmar}
          >
            {etapa === 'guardando'
              ? '💾 Guardando...'
              : `✅ Confirmar e importar ${r.total_articulos_validos} artículos`}
          </button>
        </div>

        {mensajeError && <div style={s.errorBox}>{mensajeError}</div>}
      </div>
    );
  }

  // ── Pantalla de carga / formulario ──
  return (
    <div style={s.wrap}>
      <h2 style={s.titulo}>Importar Lista Mensual</h2>

      {/* Selector mes / año / tipo */}
      <div style={s.formRow}>
        <div style={s.campo}>
          <label style={s.label}>Mes</label>
          <select style={s.select} value={mes} onChange={(e) => setMes(Number(e.target.value))}>
            {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div style={s.campo}>
          <label style={s.label}>Año</label>
          <select style={s.select} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {ANIOS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <div style={s.campo}>
          <label style={s.label}>Versión</label>
          <select style={s.select} value={version} onChange={(e) => setVersion(Number(e.target.value))}>
            <option value={1}>v1 (primera del mes)</option>
            <option value={2}>v2 (corrección)</option>
            <option value={3}>v3</option>
          </select>
        </div>
        <div style={s.campo}>
          <label style={s.label}>Proveedor</label>
          <input style={s.input} value={proveedor}
            onChange={(e) => setProveedor(e.target.value)} />
        </div>
        <div style={s.campo}>
          <label style={s.label}>Tipo de lista</label>
          <select style={s.select} value={tipoLista}
            onChange={(e) => setTipoLista(e.target.value as typeof tipoLista)}>
            {TIPOS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div style={{ ...s.campo, flex: 2 }}>
          <label style={s.label}>Observaciones (opcional)</label>
          <input style={s.input} value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="ej. Precios con ajuste de octubre" />
        </div>
      </div>

      {/* Nombre de lista que se va a crear */}
      <div style={s.nombrePreview}>
        Lista que se creará: <strong>Lista {proveedor} {MESES[mes - 1]} {anio}</strong>
        <span style={s.listaTipo}>{tipoLista}</span>
      </div>

      {/* Zona drag & drop */}
      {etapa === 'idle' && (
        <div
          style={{ ...s.dropZone, ...(dragging ? s.dropActive : {}) }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef} type="file"
            accept=".xls,.xlsx" multiple
            style={{ display: 'none' }}
            onChange={(e) => manejarArchivos(e.target.files)}
          />
          <div style={s.dropIcon}>📂</div>
          <div style={s.dropTxt}>
            Arrastrá los archivos de la lista mensual aquí, o hacé clic para seleccionar
          </div>
          <div style={s.dropSub}>
            Podés seleccionar varios archivos a la vez (.xls, .xlsx)
          </div>
        </div>
      )}

      {etapa === 'procesando' && (
        <div style={s.center}>⏳ Procesando archivos...</div>
      )}

      {etapa === 'error' && (
        <>
          <div style={s.errorBox}>{mensajeError}</div>
          <button style={s.btnSecondary} onClick={reiniciar}>← Volver a intentar</button>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Mini componente stat
// ------------------------------------------------------------------
function StatBox({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div style={s.statBox}>
      <div style={{ fontSize: '22px', fontWeight: 700, color: color ?? '#1E6FD9' }}>{value}</div>
      <div style={{ fontSize: '11px', color: '#666' }}>{label}</div>
    </div>
  );
}

// ------------------------------------------------------------------
// ESTILOS
// ------------------------------------------------------------------
const s = {
  wrap:         { padding: '24px', maxWidth: '960px', margin: '0 auto' } as React.CSSProperties,
  titulo:       { fontSize: '20px', fontWeight: 600, marginBottom: '20px', color: '#1a1a2e' } as React.CSSProperties,
  formRow:      { display: 'flex', gap: '12px', flexWrap: 'wrap' as const, marginBottom: '12px', alignItems: 'flex-end' },
  campo:        { display: 'flex', flexDirection: 'column' as const, gap: '4px', flex: 1, minWidth: '120px' },
  label:        { fontSize: '12px', fontWeight: 600, color: '#555' } as React.CSSProperties,
  input:        { padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px' } as React.CSSProperties,
  select:       { padding: '7px 10px', border: '1px solid #ddd', borderRadius: '5px', fontSize: '13px', background: '#fff' } as React.CSSProperties,
  nombrePreview:{ background: '#f0f7ff', border: '1px solid #c8dff7', borderRadius: '6px', padding: '8px 14px', fontSize: '13px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '10px' } as React.CSSProperties,
  listaTipo:    { display: 'inline-block', padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 600, background: '#e8f4fd', color: '#1E6FD9' } as React.CSSProperties,
  listaNombre:  { fontSize: '15px', fontWeight: 600, color: '#1a1a2e' } as React.CSSProperties,
  listaHeader:  { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', padding: '10px 16px', background: '#f0f7ff', borderRadius: '8px', border: '1px solid #c8dff7' } as React.CSSProperties,
  dropZone:     { border: '2px dashed #1E6FD9', borderRadius: '10px', padding: '56px 24px', textAlign: 'center' as const, cursor: 'pointer', background: '#fafcff' } as React.CSSProperties,
  dropActive:   { background: '#e8f4fd', borderColor: '#1558b0' } as React.CSSProperties,
  dropIcon:     { fontSize: '40px', marginBottom: '10px' } as React.CSSProperties,
  dropTxt:      { fontSize: '15px', color: '#444', marginBottom: '6px' } as React.CSSProperties,
  dropSub:      { fontSize: '12px', color: '#888' } as React.CSSProperties,
  center:       { padding: '40px', textAlign: 'center' as const, color: '#555', fontSize: '15px' } as React.CSSProperties,
  statsGrid:    { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '10px', marginBottom: '16px' } as React.CSSProperties,
  statBox:      { background: '#f8f8f8', border: '1px solid #eee', borderRadius: '8px', padding: '12px', textAlign: 'center' as const } as React.CSSProperties,
  familiasRow:  { display: 'flex', gap: '8px', flexWrap: 'wrap' as const, alignItems: 'center', marginBottom: '16px' },
  famBadge:     { padding: '3px 10px', background: '#e8f5e9', color: '#2e7d32', borderRadius: '12px', fontSize: '12px', fontWeight: 500 } as React.CSSProperties,
  secTit:       { fontSize: '14px', fontWeight: 600, color: '#444', margin: '16px 0 8px', borderBottom: '1px solid #eee', paddingBottom: '6px' } as React.CSSProperties,
  archivosLista:{ display: 'flex', flexDirection: 'column' as const, gap: '8px', marginBottom: '20px' },
  warnBox:      { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: '6px', padding: '10px 14px', fontSize: '13px', color: '#856404', marginBottom: '10px' } as React.CSSProperties,
  errorBox:     { background: '#fdecea', border: '1px solid #f5c6cb', borderRadius: '6px', padding: '10px 14px', fontSize: '13px', color: '#c0392b', marginBottom: '10px' } as React.CSSProperties,
  acciones:     { display: 'flex', gap: '12px', alignItems: 'center', marginTop: '8px' } as React.CSSProperties,
  btnPrimary:   { padding: '10px 24px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'pointer', fontWeight: 600 } as React.CSSProperties,
  btnSecondary: { padding: '10px 24px', background: '#fff', color: '#333', border: '1px solid #ccc', borderRadius: '6px', fontSize: '14px', cursor: 'pointer' } as React.CSSProperties,
  btnDisabled:  { padding: '10px 24px', background: '#ccc', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'not-allowed' } as React.CSSProperties,
  okBox:        { textAlign: 'center' as const, padding: '48px', background: '#f0f9f0', borderRadius: '10px', border: '1px solid #d4edda' },
  okIcon:       { fontSize: '48px', marginBottom: '12px' } as React.CSSProperties,
  okTit:        { fontSize: '20px', fontWeight: 600, color: '#2d6a4f', marginBottom: '8px' } as React.CSSProperties,
};

// Estilos del ResumenArchivo
const sa = {
  archivoCard:      { border: '1px solid #e0e0e0', borderRadius: '8px', overflow: 'hidden', background: '#fff' } as React.CSSProperties,
  archivoCardError: { borderColor: '#f5c6cb' } as React.CSSProperties,
  archivoHeader:    { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', cursor: 'pointer', background: '#fafafa' } as React.CSSProperties,
  archivoNombre:    { fontSize: '13px', fontWeight: 500, color: '#333', display: 'flex', alignItems: 'center', gap: '8px' } as React.CSSProperties,
  familiaBadge:     { padding: '1px 8px', background: '#e3f2fd', color: '#1565c0', borderRadius: '10px', fontSize: '11px', fontWeight: 600 } as React.CSSProperties,
  archivoStats:     { display: 'flex', gap: '10px', alignItems: 'center', fontSize: '12px' } as React.CSSProperties,
  statOk:           { color: '#27ae60', fontWeight: 600 } as React.CSSProperties,
  statErr:          { color: '#e74c3c', fontWeight: 600 } as React.CSSProperties,
  statIgn:          { color: '#95a5a6' } as React.CSSProperties,
  toggle:           { color: '#999', fontSize: '10px' } as React.CSSProperties,
  archivoDetalle:   { padding: '10px 14px', borderTop: '1px solid #f0f0f0', background: '#fff' } as React.CSSProperties,
  rubrosRow:        { fontSize: '12px', color: '#555', marginBottom: '6px' } as React.CSSProperties,
  errLine:          { fontSize: '12px', color: '#c0392b', marginBottom: '3px' } as React.CSSProperties,
  warnLine:         { fontSize: '12px', color: '#856404', marginBottom: '3px' } as React.CSSProperties,
  filaPrev:         { display: 'flex', gap: '10px', alignItems: 'baseline', padding: '3px 0', borderBottom: '1px solid #f8f8f8' } as React.CSSProperties,
  cod:              { background: '#f0f0f0', padding: '1px 5px', borderRadius: '3px', fontSize: '11px', fontFamily: 'monospace', minWidth: '60px' } as React.CSSProperties,
  desc:             { fontSize: '12px', color: '#333', flex: 1 } as React.CSSProperties,
  precio:           { fontSize: '12px', color: '#1E6FD9', fontFamily: 'monospace' } as React.CSSProperties,
};
