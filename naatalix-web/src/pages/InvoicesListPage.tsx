import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { invoicesApi } from '@/lib/api'
import type { Invoice } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = Invoice['statut']

const STATUT_META: Record<Statut, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon', bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',   bg: '#eff6ff', color: '#3b82f6' },
  annulee:   { label: 'Annulée',   bg: '#fee2e2', color: '#ef4444' },
}

const PAY_META = {
  paid:    { label: 'Payée',     bg: '#dcfce7', color: '#16a34a' },
  partial: { label: 'Partielle', bg: '#fef9c3', color: '#d97706' },
  unpaid:  { label: 'Impayée',   bg: '#fee2e2', color: '#ef4444' },
}

const FILTERS: { id: 'all' | Statut; label: string }[] = [
  { id: 'all',       label: 'Toutes' },
  { id: 'envoyee',   label: 'Envoyées' },
  { id: 'brouillon', label: 'Brouillon' },
  { id: 'annulee',   label: 'Annulées' },
]

function getPayStatus(inv: Invoice): 'paid' | 'partial' | 'unpaid' {
  if (inv.solde <= 0) return 'paid'
  if (inv.montantPaye > 0) return 'partial'
  return 'unpaid'
}

function isOverdue(inv: Invoice): boolean {
  if (!inv.dateEcheance || inv.solde <= 0) return false
  return new Date(inv.dateEcheance) < new Date()
}

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

function PayBadge({ inv }: { inv: Invoice }) {
  if (inv.statut !== 'envoyee') {
    const m = STATUT_META[inv.statut]
    return <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: m.bg, color: m.color }}>{m.label}</span>
  }
  const ps = getPayStatus(inv)
  const m = PAY_META[ps]
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: m.bg, color: m.color }}>{m.label}</span>
      {isOverdue(inv) && <span style={{ padding: '3px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#ef4444' }}>Retard</span>}
    </span>
  )
}

export default function InvoicesListPage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const [filter, setFilter] = useState<'all' | Statut>('all')

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', filter],
    queryFn: () =>
      invoicesApi.list(filter !== 'all' ? { statut: filter } : undefined).then((r) => r.data),
  })

  const invoices: Invoice[] = data?.data ?? []

  const nbTotal    = invoices.length
  const nbPayees   = invoices.filter((i) => getPayStatus(i) === 'paid' && i.statut === 'envoyee').length
  const nbImpayees = invoices.filter((i) => getPayStatus(i) === 'unpaid' && i.statut === 'envoyee').length
  const creances   = useMemo(() => invoices.reduce((s, i) => s + Math.max(0, i.solde), 0), [invoices])

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: '24px' }}>
      <style>{`
        .inv-row:hover { background: #f8fafc; }
        .inv-row { transition: background 0.12s; cursor: pointer; }
        .filter-pill { transition: all 0.15s; border: none; cursor: pointer; }
        @media(max-width:640px) { .inv-table-wrap { display:none; } .inv-cards { display:flex !important; } }
      `}</style>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1e293b' }}>Factures</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} facture{nbTotal > 1 ? 's' : ''} · créances :{' '}
            <span style={{ color: '#ef4444', fontWeight: 700 }}>{fmtFCFA(creances)}</span>
          </p>
        </div>
        {canWriteCommercial && (
          <button
            onClick={() => navigate('/erp/invoices/new')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nouvelle facture
          </button>
        )}
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total', value: nbTotal, bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> },
          { label: 'Payées', value: nbPayees, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
          { label: 'Impayées', value: nbImpayees, bg: '#fee2e2', color: '#ef4444',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> },
          { label: 'Créances', value: fmtFCFA(creances), bg: '#fef9c3', color: '#d97706', small: true,
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {s.icon}
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: (s as any).small ? '13px' : '22px', fontWeight: 800, color: '#1e293b', lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(s.value)}</p>
              <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0', flexWrap: 'wrap', width: 'fit-content' }}>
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
      <div className="inv-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : invoices.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucune facture trouvée</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>Modifiez vos filtres ou créez une nouvelle facture.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['N° Facture', 'Client', 'Date', 'Paiement', 'Montant TTC', 'Solde dû'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i >= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="inv-row" onClick={() => navigate(`/erp/invoices/${inv.id}`)}>
                  <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{inv.numero}</td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{inv.customer?.nom ?? `Client #${inv.customerId}`}</td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8' }}>{fmtDate(inv.createdAt)}</td>
                  <td style={{ padding: '12px 16px' }}><PayBadge inv={inv} /></td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtFCFA(inv.totalTTC)}</td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, textAlign: 'right', whiteSpace: 'nowrap', color: inv.solde > 0 ? '#ef4444' : '#16a34a' }}>
                    {inv.solde > 0 ? fmtFCFA(inv.solde) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="inv-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : invoices.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucune facture</p>
        ) : invoices.map((inv) => (
          <div key={inv.id} onClick={() => navigate(`/erp/invoices/${inv.id}`)}
            style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{inv.numero}</span>
                <PayBadge inv={inv} />
              </div>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.customer?.nom ?? `Client #${inv.customerId}`}</p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                {fmtDate(inv.createdAt)} · {fmtFCFA(inv.totalTTC)}
                {inv.solde > 0 && <span style={{ color: '#ef4444', fontWeight: 600 }}> · dû {fmtFCFA(inv.solde)}</span>}
              </p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </div>
        ))}
      </div>
    </div>
  )
}
