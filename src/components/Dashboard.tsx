// src/components/Dashboard.tsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useDashboard } from '../hooks/useDashboard';
import { useAuth } from '../contexts/AuthContext';

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statValue}>{value}</div>
      <div style={styles.statLabel}>{label}</div>
      {sub && <div style={styles.statSub}>{sub}</div>}
    </div>
  );
}

function AccionBtn({ label, to, disabled }: { label: string; to: string; disabled?: boolean }) {
  const navigate = useNavigate();
  return (
    <button
      style={{ ...styles.accionBtn, ...(disabled ? styles.accionBtnDis : {}) }}
      disabled={disabled}
      onClick={() => navigate(to)}
    >
      {label}
    </button>
  );
}

export function Dashboard() {
  const { stats, cargando, error } = useDashboard();
  const { esAdmin, perfil }        = useAuth();

  if (cargando) return <div style={styles.center}>Cargando estadísticas...</div>;
  if (error)    return <div style={{ ...styles.center, color: '#c0392b' }}>{error}</div>;
  if (!stats)   return null;

  const ultimaFecha = stats.ultimaImportacion
    ? new Date(stats.ultimaImportacion).toLocaleDateString('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      })
    : '—';

  return (
    <div style={styles.wrap}>
      <h2 style={styles.titulo}>Bienvenido{perfil ? `, ${perfil.nombre}` : ''}</h2>

      {/* Stats */}
      <div style={styles.statsGrid}>
        <StatCard label="Listas vigentes"     value={stats.totalListasVigentes} />
        <StatCard label="Artículos vigentes"  value={stats.totalArticulosVigentes} />
        <StatCard label="Precios especiales"  value={stats.totalEspecialesActivos} />
        <StatCard label="Última importación"  value={ultimaFecha} />
      </div>

      {/* Listas vigentes activas */}
      {stats.listasVigentes.length > 0 && (
        <div style={styles.section}>
          <h3 style={styles.secTitulo}>Listas vigentes</h3>
          <table style={styles.tabla}>
            <thead>
              <tr>
                {['Nombre', 'Tipo', 'Vigencia', 'Proveedor'].map((h) => (
                  <th key={h} style={styles.th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.listasVigentes.map((l) => (
                <tr key={l.id} style={styles.tr}>
                  <td style={styles.td}>{l.nombre}</td>
                  <td style={styles.td}><span style={styles.badge(l.tipo)}>{l.tipo}</span></td>
                  <td style={styles.td}>{l.fecha_vigencia}</td>
                  <td style={styles.td}>{l.proveedor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Acciones rápidas */}
      <div style={styles.section}>
        <h3 style={styles.secTitulo}>Acciones rápidas</h3>
        <div style={styles.acciones}>
          {esAdmin && <AccionBtn label="📥 Importar Lista"   to="/importar" />}
          <AccionBtn             label="📋 Ver Historial"    to="/historial" />
          <AccionBtn             label="🔍 Consulta Rápida"  to="/busqueda" />
          <AccionBtn             label="📊 Comparativo"      to="/comparativo" />
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// ESTILOS INLINE — simples, sin Tailwind, sin librerías
// ------------------------------------------------------------------
const styles = {
  wrap:       { padding: '24px', maxWidth: '960px', margin: '0 auto' } as React.CSSProperties,
  titulo:     { fontSize: '22px', fontWeight: 600, marginBottom: '20px', color: '#1a1a2e' } as React.CSSProperties,
  center:     { padding: '40px', textAlign: 'center' as const, color: '#555' },
  statsGrid:  { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' } as React.CSSProperties,
  statCard:   { background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '20px', textAlign: 'center' as const, boxShadow: '0 1px 4px rgba(0,0,0,.05)' },
  statValue:  { fontSize: '28px', fontWeight: 700, color: '#1E6FD9', marginBottom: '4px' } as React.CSSProperties,
  statLabel:  { fontSize: '13px', color: '#666' } as React.CSSProperties,
  statSub:    { fontSize: '11px', color: '#999', marginTop: '2px' } as React.CSSProperties,
  section:    { marginBottom: '32px' } as React.CSSProperties,
  secTitulo:  { fontSize: '15px', fontWeight: 600, color: '#333', marginBottom: '12px', borderBottom: '1px solid #eee', paddingBottom: '8px' } as React.CSSProperties,
  tabla:      { width: '100%', borderCollapse: 'collapse' as const, fontSize: '13px' },
  th:         { background: '#f5f5f5', padding: '8px 12px', textAlign: 'left' as const, fontWeight: 600, color: '#444', borderBottom: '2px solid #e0e0e0' },
  tr:         { borderBottom: '1px solid #f0f0f0' } as React.CSSProperties,
  td:         { padding: '8px 12px', color: '#333' } as React.CSSProperties,
  acciones:   { display: 'flex', gap: '12px', flexWrap: 'wrap' as const },
  accionBtn:  { padding: '10px 20px', background: '#1E6FD9', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '14px', cursor: 'pointer', fontWeight: 500 } as React.CSSProperties,
  accionBtnDis: { background: '#aaa', cursor: 'not-allowed' } as React.CSSProperties,
  badge: (tipo: string): React.CSSProperties => ({
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '11px',
    fontWeight: 600,
    background: tipo === 'normal' ? '#e8f4fd' : tipo === 'especial' ? '#fef3e2' : '#f0f9f0',
    color:      tipo === 'normal' ? '#1E6FD9' : tipo === 'especial' ? '#e67e22' : '#27ae60',
  }),
};
