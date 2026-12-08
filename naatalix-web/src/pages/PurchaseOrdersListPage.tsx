import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { purchaseOrdersApi } from '@/lib/api'
import type { PurchaseOrder } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = PurchaseOrder['statut']

const STATUS_BADGE: Record<Statut, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon',  bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',    bg: '#eff6ff', color: '#3b82f6' },
  confirmee: { label: 'Confirmée',  bg: '#fef9c3', color: '#d97706' },
  recue:     { label: 'Reçue',      bg: '#dcfce7', color: '#16a34a' },
  annulee:   { label: 'Annulée',    bg: '#fee2e2', color: '#ef4444' },
}

const STATUS_FILTERS: { id: 'all' | Statut; label: string }[] = [
  { id: 'all',       label: 'Tous' },
  { id: 'envoyee',   label: 'Envoyés' },
  { id: 'confirmee', label: 'Confirmés' },
  { id: 'recue',     label: 'Reçus' },
  { id: 'brouillon', label: 'Brouillon' },
  { id: 'annulee',   label: 'Annulés' },
]

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

export default function PurchaseOrdersListPage() {
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()
  const [activeFilter, setActiveFilter] = useState<'all' | Statut>('all')

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', activeFilter],
    queryFn: () =>
      purchaseOrdersApi
        .list(activeFilter !== 'all' ? { statut: activeFilter, limit: 200 } : { limit: 200 })
        .then((r) => r.data),
  })

  const orders: PurchaseOrder[] = data?.data ?? []

  const nbByStatus = (s: Statut) => (data?.data ?? []).filter((o: PurchaseOrder) => o.statut === s).length
  const totalTTC = orders.reduce((sum, o) => sum + (o.totalTTC ?? 0), 0)
  const totalDu  = orders.reduce((sum, o) => sum + ((o as any).soldeRestant ?? 0), 0)

  const handleExport = async () => {
    try {
      const res = await purchaseOrdersApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'bons-commande.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .po-row:hover { background: #f8fafc; cursor: pointer; }
        .po-row { transition: background 0.12s; }
        .po-pill { transition: all 0.15s; border: none; cursor: pointer; flex-shrink: 0; }
        .po-new-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .po-filter-group { display:flex; gap:6px; overflow-x:auto; scrollbar-width:none; margin-bottom:14px; }
        .po-filter-group::-webkit-scrollbar { display:none; }
        @media(max-width:480px) { .po-new-btn { width:100%; justify-content:center; } }
        @media(max-width:640px) { .po-table-wrap { display:none; } .po-cards { display:flex !important; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Bons de commande</h1>
          <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {orders.length} bon{orders.length > 1 ? 's' : ''} · {orders.filter((o) => !['recue','annulee'].includes(o.statut)).length} en cours
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Exporter CSV
          </button>
          {canWriteStock && (
            <button onClick={() => navigate('/purchase-orders/new')} className="po-new-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau bon
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total TTC',  value: fmtFCFA(totalTTC), small: true,  bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg> },
          { label: 'Solde dû',   value: fmtFCFA(totalDu),  small: true,  bg: totalDu > 0 ? '#fee2e2' : '#f1f5f9', color: totalDu > 0 ? '#ef4444' : '#94a3b8',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
          { label: 'Reçus',      value: String(nbByStatus('recue')),     small: false, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12H2l10-10 10 10h-3"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><rect x="9" y="12" width="6" height="9"/></svg> },
          { label: 'En attente', value: String(nbByStatus('envoyee') + nbByStatus('confirmee')), small: false, bg: '#fef9c3', color: '#d97706',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>
              {s.icon}
            </div>
            <p style={{ margin: 0, fontSize: s.small ? '12px' : '22px', fontWeight: 800, color: s.color, lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</p>
            <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter pills */}
      <div className="po-filter-group">
        {STATUS_FILTERS.map((f) => (
          <button key={f.id} className="po-pill"
            onClick={() => setActiveFilter(f.id)}
            style={{ padding: '5px 14px', borderRadius: '100px', fontSize: '12px', fontWeight: 600, background: activeFilter === f.id ? 'var(--color-primary)' : '#f1f5f9', color: activeFilter === f.id ? '#fff' : '#64748b' }}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Table desktop */}
      <div className="po-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucun bon de commande</p>
            {canWriteStock && (
              <button onClick={() => navigate('/purchase-orders/new')} style={{ marginTop: '16px', padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Créer un bon de commande
              </button>
            )}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '640px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['N° Bon', 'Fournisseur', 'Date', 'Statut', 'Total HT', 'Total TTC'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i >= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((po) => {
                const badge = STATUS_BADGE[po.statut] ?? STATUS_BADGE.brouillon
                const overdue = (po as any).dateEcheance && (po as any).soldeRestant > 0 && new Date((po as any).dateEcheance) < new Date()
                return (
                  <tr key={po.id} className="po-row" onClick={() => navigate(`/purchase-orders/${po.id}`)}>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{po.numero}</span>
                        {overdue && <span style={{ padding: '2px 6px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fee2e2', color: '#ef4444' }}>Retard</span>}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                      {(po as any).supplier?.nom ?? `Fournisseur #${po.supplierId}`}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{fmtDate(po.dateCommande)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap' }}>{fmtFCFA(po.sousTotal)}</td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmtFCFA(po.totalTTC)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Mobile cards */}
      <div className="po-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {orders.map((po) => {
          const badge = STATUS_BADGE[po.statut] ?? STATUS_BADGE.brouillon
          return (
            <div key={po.id} onClick={() => navigate(`/purchase-orders/${po.id}`)}
              style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{po.numero}</span>
                <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
              </div>
              <p style={{ margin: '0 0 4px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{(po as any).supplier?.nom ?? '—'}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94a3b8' }}>
                <span>{fmtDate(po.dateCommande)}</span>
                <span style={{ fontWeight: 700, color: '#1e293b' }}>{fmtFCFA(po.totalTTC)}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
