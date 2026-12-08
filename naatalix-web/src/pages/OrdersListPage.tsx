import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ordersApi } from '@/lib/api'
import type { SalesOrder } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = SalesOrder['statut']

const STATUS_META: Record<Statut, { label: string; bg: string; color: string }> = {
  brouillon:      { label: 'Brouillon',       bg: '#f1f5f9', color: '#64748b' },
  confirmee:      { label: 'Confirmée',        bg: '#eff6ff', color: '#3b82f6' },
  en_preparation: { label: 'En préparation',   bg: '#fef9c3', color: '#d97706' },
  livree:         { label: 'Livrée',           bg: '#dcfce7', color: '#16a34a' },
  annulee:        { label: 'Annulée',          bg: '#fee2e2', color: '#ef4444' },
}

const FILTERS: { id: 'all' | Statut; label: string }[] = [
  { id: 'all',           label: 'Toutes' },
  { id: 'confirmee',     label: 'Confirmée' },
  { id: 'en_preparation', label: 'En prép.' },
  { id: 'livree',        label: 'Livrée' },
  { id: 'annulee',       label: 'Annulée' },
]

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

function StatusBadge({ statut }: { statut: Statut }) {
  const m = STATUS_META[statut] ?? STATUS_META.brouillon
  return (
    <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: m.bg, color: m.color }}>
      {m.label}
    </span>
  )
}

export default function OrdersListPage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const [filter, setFilter] = useState<'all' | Statut>('all')

  const { data, isLoading } = useQuery({
    queryKey: ['orders', filter],
    queryFn: () =>
      ordersApi.list(filter !== 'all' ? { statut: filter } : undefined).then((r) => r.data),
  })

  const orders: SalesOrder[] = data?.data ?? []

  const nbTotal       = orders.length
  const nbConfirmee   = orders.filter((o) => o.statut === 'confirmee').length
  const nbPreparation = orders.filter((o) => o.statut === 'en_preparation').length
  const nbLivree      = orders.filter((o) => o.statut === 'livree').length
  const totalVol      = useMemo(() => orders.reduce((s, o) => s + o.totalTTC, 0), [orders])

  const handleExport = async () => {
    try {
      const res = await ordersApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'commandes.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .ord-row:hover { background: #f8fafc; }
        .ord-row { transition: background 0.12s; cursor: pointer; }
        .filter-pill { transition: all 0.15s; border: none; cursor: pointer; flex-shrink: 0; }
        .ord-new-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .ord-filter-group { overflow-x:auto; scrollbar-width:none; }
        .ord-filter-group::-webkit-scrollbar { display:none; }
        @media(max-width:640px) { .ord-table-wrap { display:none; } .ord-cards { display:flex !important; } }
        @media(max-width:480px) { .ord-new-btn { width:100%; justify-content:center; } }
      `}</style>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Commandes clients</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} commande{nbTotal > 1 ? 's' : ''} · {fmtFCFA(totalVol)} de volume total
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Exporter CSV
          </button>
          {canWriteCommercial && (
            <button onClick={() => navigate('/erp/quotes')} title="Les commandes sont créées à partir d'un devis accepté" className="ord-new-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              Via les devis
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total', value: nbTotal, bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/></svg> },
          { label: 'Confirmées', value: nbConfirmee, bg: '#eff6ff', color: '#3b82f6',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
          { label: 'En préparation', value: nbPreparation, bg: '#fef9c3', color: '#d97706',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
          { label: 'Livrées', value: nbLivree, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {s.icon}
            </div>
            <div>
              <p style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{s.value}</p>
              <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ marginBottom: '14px' }}>
        <div className="ord-filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {FILTERS.map((f) => (
            <button key={f.id} className="filter-pill"
              onClick={() => setFilter(f.id)}
              style={{
                padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600,
                background: filter === f.id ? '#fff' : 'transparent',
                color: filter === f.id ? 'var(--color-primary)' : '#94a3b8',
                boxShadow: filter === f.id ? '0 1px 4px rgba(0,0,0,.08)' : 'none',
              }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table (desktop) */}
      <div className="ord-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucune commande pour ce statut</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>Les commandes sont créées à partir des devis acceptés.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['N° Commande', 'Client', 'Date', 'Statut', 'Montant TTC'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i === 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="ord-row" onClick={() => navigate(`/erp/orders/${o.id}`)}>
                  <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{o.numero}</td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{o.customer?.nom ?? `Client #${o.customerId}`}</td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8' }}>{fmtDate(o.createdAt)}</td>
                  <td style={{ padding: '12px 16px' }}><StatusBadge statut={o.statut} /></td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtFCFA(o.totalTTC)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="ord-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : orders.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucune commande</p>
        ) : orders.map((o) => (
          <div key={o.id} onClick={() => navigate(`/erp/orders/${o.id}`)}
            style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{o.numero}</span>
                <StatusBadge statut={o.statut} />
              </div>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.customer?.nom ?? `Client #${o.customerId}`}</p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>{fmtDate(o.createdAt)} · {fmtFCFA(o.totalTTC)}</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </div>
        ))}
      </div>
    </div>
  )
}
