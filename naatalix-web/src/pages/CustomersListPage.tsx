import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { customersApi } from '@/lib/api'
import type { Customer } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut     = Customer['statut']
type TypeClient = Customer['type']

const TYPE_LABEL: Record<TypeClient, string> = {
  particulier: 'Particulier',
  entreprise:  'Entreprise',
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

function getInitials(nom: string) {
  return nom.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
}

const AVATAR_COLORS = ['#5f5ba4', '#38bdf8', '#34d399', '#f59e0b', '#f87171', '#a78bfa', '#fb7185']
function avatarColor(id: number) { return AVATAR_COLORS[id % AVATAR_COLORS.length] }

export default function CustomersListPage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const [statutFilter, setStatutFilter] = useState<'all' | Statut>('all')
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['customers', statutFilter],
    queryFn:  () =>
      customersApi
        .list(statutFilter !== 'all' ? { statut: statutFilter, limit: 200 } : { limit: 200 })
        .then((r) => r.data),
  })

  const customers: Customer[] = data?.data ?? []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.nom.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.telephone ?? '').includes(q),
    )
  }, [customers, search])

  const nbClients   = customers.filter((c) => c.statut === 'client').length
  const nbProspects = customers.filter((c) => c.statut === 'prospect').length
  const nbTotal     = customers.length

  const handleExport = async () => {
    try {
      const res = await customersApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'clients.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .cust-table-row:hover { background: #f8fafc; }
        .cust-table-row { transition: background 0.12s; cursor: pointer; }
        .filter-btn { transition: all 0.15s; border: none; cursor: pointer; }
        @media(max-width:640px) { .cust-table-wrap { display:none; } .cust-cards { display:flex !important; } }
        .cust-action-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 18px; border-radius: 10px; border: none; background: var(--color-primary); color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
        @media(max-width:480px) { .cust-action-btn { width: 100%; justify-content: center; } }
      `}</style>

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Clients & Prospects</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} contact{nbTotal > 1 ? 's' : ''} · {nbClients} client{nbClients > 1 ? 's' : ''} · {nbProspects} prospect{nbProspects > 1 ? 's' : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Exporter CSV
          </button>
          {canWriteCommercial && (
            <button onClick={() => navigate('/crm/clients/new')} className="cust-action-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau client
            </button>
          )}
        </div>
      </div>

      {/* ── Stat cards ───────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total contacts', value: nbTotal,     bg: '#f0f4ff', color: '#5f5ba4', iconPath: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
          { label: 'Clients',        value: nbClients,   bg: '#dcfce7', color: '#16a34a', iconPath: 'M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4 12 14.01l-3-3' },
          { label: 'Prospects',      value: nbProspects, bg: '#fef9c3', color: '#d97706', iconPath: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 8v4 M12 16h.01' },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {s.iconPath.split(' M').map((d, i) => <path key={i} d={(i > 0 ? 'M' : '') + d} />)}
              </svg>
            </div>
            <div>
              <p style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{s.value}</p>
              <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters + search ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
        <div style={{ display: 'flex', gap: '6px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {(['all', 'client', 'prospect'] as const).map((s) => (
            <button key={s} className="filter-btn"
              onClick={() => setStatutFilter(s)}
              style={{
                padding: '6px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 600,
                background: statutFilter === s ? '#fff' : 'transparent',
                color: statutFilter === s ? 'var(--color-primary)' : '#94a3b8',
                boxShadow: statutFilter === s ? '0 1px 4px rgba(0,0,0,.08)' : 'none',
              }}>
              {s === 'all' ? 'Tous' : s === 'client' ? 'Clients' : 'Prospects'}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '320px' }}>
          <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, email ou téléphone…" aria-label="Rechercher"
            style={{ width: '100%', padding: '8px 12px 8px 32px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', color: '#334155', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>
      </div>

      {/* ── Table (desktop) ──────────────────────────────────────────────── */}
      <div className="cust-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <div style={{ fontSize: '32px', marginBottom: '12px' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block' }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </div>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucun résultat</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>Modifiez vos filtres ou ajoutez un client.</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['Client', 'Type', 'Statut', 'Contact', 'Depuis'].map((h) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="cust-table-row" onClick={() => navigate(`/crm/clients/${c.id}`)}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: avatarColor(c.id) + '1a', color: avatarColor(c.id), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 800, flexShrink: 0 }}>
                        {getInitials(c.nom)}
                      </div>
                      <div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{c.nom}</p>
                        {c.segment && <p style={{ margin: '1px 0 0', fontSize: '11px', color: '#94a3b8' }}>{c.segment}</p>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>{TYPE_LABEL[c.type]}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{
                      padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700,
                      background: c.statut === 'client' ? '#dcfce7' : '#fef9c3',
                      color:      c.statut === 'client' ? '#16a34a' : '#d97706',
                    }}>
                      {c.statut === 'client' ? 'Client' : 'Prospect'}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <p style={{ margin: 0, fontSize: '12px', color: '#334155' }}>{c.telephone ?? '—'}</p>
                    {c.email && <p style={{ margin: '1px 0 0', fontSize: '11px', color: '#94a3b8' }}>{c.email}</p>}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                    {fmtDate(c.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Cards (mobile) ───────────────────────────────────────────────── */}
      <div className="cust-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucun résultat</p>
        ) : (
          filtered.map((c) => (
            <div key={c.id} onClick={() => navigate(`/crm/clients/${c.id}`)}
              style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: avatarColor(c.id) + '1a', color: avatarColor(c.id), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 800, flexShrink: 0 }}>
                {getInitials(c.nom)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nom}</p>
                  <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: c.statut === 'client' ? '#dcfce7' : '#fef9c3', color: c.statut === 'client' ? '#16a34a' : '#d97706', flexShrink: 0 }}>
                    {c.statut === 'client' ? 'Client' : 'Prospect'}
                  </span>
                </div>
                <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>{c.telephone ?? c.email ?? TYPE_LABEL[c.type]}</p>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
