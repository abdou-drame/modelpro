import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { quotesApi } from '@/lib/api'
import type { Quote } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = Quote['statut']

const STATUS_META: Record<Statut, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon',  bg: '#f1f5f9', color: '#64748b' },
  envoye:    { label: 'Envoyé',     bg: '#eff6ff', color: '#3b82f6' },
  accepte:   { label: 'Accepté',    bg: '#dcfce7', color: '#16a34a' },
  refuse:    { label: 'Refusé',     bg: '#fee2e2', color: '#ef4444' },
  expire:    { label: 'Expiré',     bg: '#fef9c3', color: '#d97706' },
}

const FILTERS: { id: 'all' | Statut; label: string }[] = [
  { id: 'all',       label: 'Tous' },
  { id: 'brouillon', label: 'Brouillon' },
  { id: 'envoye',    label: 'Envoyé' },
  { id: 'accepte',   label: 'Accepté' },
  { id: 'refuse',    label: 'Refusé' },
  { id: 'expire',    label: 'Expiré' },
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

export default function QuotesListPage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const [filter, setFilter] = useState<'all' | Statut>('all')
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['quotes', filter],
    queryFn: () =>
      quotesApi.list(filter !== 'all' ? { statut: filter } : undefined).then((r) => r.data),
  })

  const quotes: Quote[] = data?.data ?? []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return quotes
    return quotes.filter(
      (qt) =>
        qt.numero.toLowerCase().includes(q) ||
        (qt.customer?.nom ?? '').toLowerCase().includes(q),
    )
  }, [quotes, search])

  const nbTotal    = quotes.length
  const nbAccepte  = quotes.filter((q) => q.statut === 'accepte').length
  const nbEnAttente = quotes.filter((q) => q.statut === 'envoye').length
  const totalVol   = quotes.reduce((s, q) => s + q.totalTTC, 0)

  const handleExport = async () => {
    try {
      const res = await quotesApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'devis.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .qt-row:hover { background: #f8fafc; }
        .qt-row { transition: background 0.12s; cursor: pointer; }
        .filter-pill { transition: all 0.15s; border: none; cursor: pointer; flex-shrink: 0; }
        .qt-new-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .qt-filter-group { overflow-x:auto; scrollbar-width:none; }
        .qt-filter-group::-webkit-scrollbar { display:none; }
        @media(max-width:640px) { .qt-table-wrap { display:none; } .qt-cards { display:flex !important; } }
        @media(max-width:480px) { .qt-new-btn { width:100%; justify-content:center; } }
      `}</style>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Devis</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} devis · {fmtFCFA(totalVol)} de volume total
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Exporter CSV
          </button>
          {canWriteCommercial && (
            <button onClick={() => navigate('/erp/quotes/new')} className="qt-new-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau devis
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total devis', value: nbTotal, bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg> },
          { label: 'Acceptés', value: nbAccepte, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
          { label: 'En attente', value: nbEnAttente, bg: '#eff6ff', color: '#3b82f6',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
          { label: 'Volume total', value: fmtFCFA(totalVol), bg: '#fef9c3', color: '#d97706', small: true,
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

      {/* Filters + search */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
        <div className="qt-filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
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
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '300px' }}>
          <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="N° ou client…"
            style={{ width: '100%', padding: '8px 12px 8px 32px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', color: '#334155', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* Table (desktop) */}
      <div className="qt-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucun devis trouvé</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>Modifiez vos filtres ou créez un nouveau devis.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['Numéro', 'Client', 'Date', 'Statut', 'Montant TTC', 'PDF'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i >= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((qt) => (
                <tr key={qt.id} className="qt-row" onClick={() => navigate(`/erp/quotes/${qt.id}`)}>
                  <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{qt.numero}</td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{qt.customer?.nom ?? `Client #${qt.customerId}`}</td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8' }}>{fmtDate(qt.createdAt)}</td>
                  <td style={{ padding: '12px 16px' }}><StatusBadge statut={qt.statut} /></td>
                  <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtFCFA(qt.totalTTC)}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); quotesApi.getPdf(qt.id).then((r) => { const u = URL.createObjectURL(r.data as Blob); window.open(u, '_blank') }) }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', color: 'var(--color-primary)', fontWeight: 600, padding: '4px 8px', borderRadius: '6px' }}>
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="qt-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucun résultat</p>
        ) : filtered.map((qt) => (
          <div key={qt.id} onClick={() => navigate(`/erp/quotes/${qt.id}`)}
            style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{qt.numero}</span>
                <StatusBadge statut={qt.statut} />
              </div>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{qt.customer?.nom ?? `Client #${qt.customerId}`}</p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>{fmtDate(qt.createdAt)} · {fmtFCFA(qt.totalTTC)}</p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </div>
        ))}
      </div>
    </div>
  )
}
