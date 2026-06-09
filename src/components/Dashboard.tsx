// src/components/Dashboard.tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useDashboard } from '../hooks/useDashboard';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { ListaPrecio } from '../types';

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div style={st.statCard}>
      <div style={st.statValue}>{value}</div>
      <div style={st.statLabel}>{label}</div>
      {sub && <div style={st.statSub}>{sub}</div>}
    </div>
  );
}

function AccionBtn({ label, to, disabled }: { label: string; to: string; disabled?: boolean }) {
  const navigate = useNavigate();
  return (
    <button
      style={{ ...st.accionBtn, ...(disabled ? st.accionBtnDis : {}) }}
      disabled={disabled}
      onClick={() => navigate(to)}
    >{label}</button>
  );
}

// Componente para resolver un grupo de duplicados
function GrupoDuplicado({ grupo, onResuelto }: { grupo: ListaPrecio[]; onResuelto: () => void }) {
  const [procesando, setProcesando] = React.useState(false);
  const [error,      setError]      = React.useState<string | null>(null);

  const marcarHistorica = async (listaId: string) => {
    setProcesando(true);
    setError(null);
    const { error: err } = await supabase
      .from('listas_precio')
      .update({ estado: 'historica', es_vigente: false })
      .eq('id', listaId);
    if (err) setError(err.message);
    else onResuelto();
    setProcesando(false);
  };

  return (
    <div style={st.dupGrupo}>
      <div style={st.dupTit}>
        ⚠️ Duplicado: {grupo[0].proveedor} — {grupo[0].tipo} — {grupo[0].mes_vigencia}/{grupo[0].anio_vigencia}
      </div>
      {error && <div style={st.dupError}>{error}</div>}
      {grupo.map(l => (
        <div key={l.id} style={st.dupFila}>
          <div style={st.dupInfo}>
            <strong>{l.nombre}</strong>
            <span style={st.dupMeta}> v{l.version_mes} — cargada {new Date(l.fecha_carga).toLocaleDateString('es-AR')}</span>
          </div>
          <button
            style={st.btnHistorica}
            disabled={procesando}
            onClick={() => marcarHistorica(l.id)}
            title="Marcar como histórica (deja de aparecer como vigente)"
          >
            Marcar histórica
          </button>
        </div>
      ))}
    </div>
  );
}

export function Dashboard() {
  const { stats, cargando, error, } = useDashboard();
  const { esAdmin, perfil }         = useAuth();
  const [statsLocal, setStatsLocal] = React.useState(stats);

  // Sincronizar stats locales cuando llegan del hook
  React.useEffect(() => { setStatsLocal(stats); }, [stats]);

  const recargar = () => window.location.reload();

  if (cargando) return <div style={st.center}>Cargando estadísticas...</div>;
  if (error)    return <div style={{ ...st.center, color: '#c0392b' }}>{error}</div>;
  if (!statsLocal) return null;

  const ultimaFecha = statsLocal.ultimaImportacion
    ? new Date(statsLocal.ultimaImportacion).toLocaleDateString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—';

  return (
    <div style={st.wrap}>
      <h2 style={st.titulo}>Bienvenido{perfil ? `, ${perfil.nombre}` : ''}</h2>

      {/* Alerta duplicados */}
      {statsLocal.hayDuplicados && (
        <div style={st.alertaDup}>
          <strong>⚠️ Hay listas vigentes duplicadas</strong>
          <p style={{ margin: '4px 0 12px', fontSize: '13px' }}>
            Existen {statsLocal.duplicados.length} grupo(s) con más de una lista vigente para el mismo mes.
            Esto puede causar artículos duplicados en Consulta Rápida. Resolvé los duplicados marcando
            la lista incorrecta como histórica.
          </p>
          {statsLocal.duplicados.map((grupo, i) => (
            <GrupoDuplicado key={i} grupo={grupo} onResuelto={recargar} />
          ))}
        </div>
      )}

      {/* Stats */}
      <div style={st.statsGrid}>
        <StatCard label="Listas vigentes"    value={statsLocal.totalListasVigentes} />
        <StatCard label="Artículos vigentes" value={statsLocal.totalArticulosVigentes.toLocaleString('es-AR')} />
        <StatCard label="Precios especiales" value={statsLocal.totalEspecialesActivos} />
        <StatCard label="Última importación" value={ultimaFecha} />
      </div>

      {/* Listas vigentes */}
      {statsLocal.listasVigentes.length > 0 && (
        <div style={st.section}>
          <h3 style={st.secTitulo}>Listas vigentes</h3>
          <table style={st.tabla}>
            <thead>
              <tr>
                {['Nombre', 'Tipo', 'Vigencia', 'Ver', 'Proveedor'].map(h => (
                  <th key={h} style={st.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {statsLocal.listasVigentes.map(l => (
                <tr key={l.id} style={st.tr}>
                  <td style={st.td}>{l.nombre}</td>
                  <td style={st.td}><span style={badge(l.tipo)}>{l.tipo}</span></td>
                  <td style={st.td}>{l.fecha_vigencia}</td>
                  <td style={st.td}>{l.es_vigente ? <span style={st.vigentePill}>✓ vigente</span> : <span style={st.histPill}>versión anterior</span>}</td>
                  <td style={st.td}>{l.proveedor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Acciones */}
      <div style={st.section}>
        <h3 style={st.secTitulo}>Acciones rápidas</h3>
        <div style={st.acciones}>
          {esAdmin && <AccionBtn label="📥 Importar Lista"      to="/importar" />}
          {esAdmin && <AccionBtn label="✏️ Corrección Precios"  to="/correccion" />}
          <AccionBtn             label="📋 Ver Historial"       to="/historial" />
          <AccionBtn             label="🔍 Consulta Rápida"     to="/consulta" />
          <AccionBtn             label="📊 Comparativo"         to="/comparativo" />
        </div>
      </div>
    </div>
  );
}

const badge = (tipo: string): React.CSSProperties => ({
  display: 'inline-block', padding: '2px 8px', borderRadius: '10px',
  fontSize: '11px', fontWeight: 600,
  background: tipo === 'normal' ? '#e8f4fd' : tipo === 'especial' ? '#fef3e2' : '#f0f9f0',
  color:      tipo === 'normal' ? '#1E6FD9' : tipo === 'especial' ? '#e67e22' : '#27ae60',
});

const st = {
  wrap:         { padding: '24px', maxWidth: '960px', margin: '0 auto' } as React.CSSProperties,
  titulo:       { fontSize: '22px', fontWeight: 600, marginBottom: '20px', color: '#1a1a2e' } as React.CSSProperties,
  center:       { padding: '40px', textAlign: 'center' as const, color: '#555' },
  statsGrid:    { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' } as React.CSSProperties,
  statCard:     { background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '20px', textAlign: 'center' as const, boxShadow: '0 1px 4px rgba(0,0,0,.05)' },
  statValue:    { fontSize: '28px', fontWeight: 700, color: '#1E6FD9', marginBottom: '4px' } as React.CSSProperties,
  statLabel:    { fontSize: '13px', color: '#666' } as React.CSSProperties,
  statSub:      { fontSize: '11px', color: '#999', marginTop: '2px' } as React.CSSProperties,
  section:      { marginBottom: '32px' } as React.CSSProperties,
  secTitulo:    { fontSize: '15px', fontWeight: 600, color: '#333', marginBottom: '12px', borderBottom: '1px solid #eee', paddingBottom: '8px' } as React.CSSProperties,
  tabla:        { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px' },
  th:           { background: '#f5f5f5', padding: '8px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0' },
  tr:           { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  td:           { padding: '8px 12px', color: '#333' } as React.CSSProperties,
  acciones:     { display: 'flex', gap: '12px', flexWrap: 'wrap' as const },
  accionBtn:    { padding: '10px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'pointer', fontWeight: 500 } as React.CSSProperties,
  accionBtnDis: { background: '#aaa', cursor: 'not-allowed' } as React.CSSProperties,
  vigentePill:  { background: '#e8f5e9', color: '#2e7d32', fontSize: '11px', padding: '2px 7px', borderRadius: '8px', fontWeight: 600 } as React.CSSProperties,
  histPill:     { background: '#f5f5f5', color: '#888', fontSize: '11px', padding: '2px 7px', borderRadius: '8px' } as React.CSSProperties,
  alertaDup:    { background: '#fff8e1', border: '1px solid #ffe082', borderRadius: '10px', padding: '16px 20px', marginBottom: '24px' } as React.CSSProperties,
  dupGrupo:     { background: '#fff', border: '1px solid #ffcc02', borderRadius: '8px', padding: '12px 14px', marginTop: '10px' } as React.CSSProperties,
  dupTit:       { fontWeight: 600, fontSize: '13px', color: '#7a5800', marginBottom: '8px' } as React.CSSProperties,
  dupFila:      { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0', borderTop: '1px solid #fdf3d1' } as React.CSSProperties,
  dupInfo:      { fontSize: '13px', color: '#333' } as React.CSSProperties,
  dupMeta:      { color: '#888', fontWeight: 400 } as React.CSSProperties,
  dupError:     { color: '#c0392b', fontSize: '12px', margin: '4px 0' } as React.CSSProperties,
  btnHistorica: { padding: '5px 12px', background: '#fff3e0', color: '#e65100', border: '1px solid #ffcc80', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' as const } as React.CSSProperties,
};
