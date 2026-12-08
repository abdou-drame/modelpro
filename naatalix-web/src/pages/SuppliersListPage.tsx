import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { suppliersApi } from '@/lib/api'
import type { Supplier } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

export default function SuppliersListPage() {
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => suppliersApi.list({ limit: 200 }).then((r) => r.data),
  })

  const suppliers: Supplier[] = data?.data ?? []

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return suppliers
    return suppliers.filter(
      (s) =>
        s.nom.toLowerCase().includes(q) ||
        (s.adresse ?? '').toLowerCase().includes(q) ||
        (s.telephone ?? '').includes(q) ||
        (s.email ?? '').toLowerCase().includes(q),
    )
  }, [suppliers, search])

  const nbTotal  = suppliers.length
  const nbActifs = suppliers.filter((s) => s.statut === 'actif').length
  const nbInactifs = suppliers.filter((s) => s.statut === 'inactif').length

  const handleExport = async () => {
    try {
      const res = await suppliersApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'fournisseurs.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .sup-row:hover { background: #f8fafc; cursor: pointer; }
        .sup-row { transition: background 0.12s; }
        .sup-input { width: 100%; padding: 9px 12px; border-radius: 9px; border: 1px solid #e2e8f0; background: #fff; font-size: 13px; color: #334155; outline: none; box-sizing: border-box; font-family: inherit; transition: border-color 0.15s; }
        .sup-input:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent); }
        .sup-new-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; }
        @media(max-width:480px) { .sup-new-btn { width:100%; justify-content:center; } }
        @media(max-width:640px) { .sup-table-wrap { display:none; } .sup-cards { display:flex !important; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Fournisseurs</h1>
            <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#d97706' }}>Pro+</span>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} fournisseur{nbTotal > 1 ? 's' : ''} · {nbActifs} actif{nbActifs > 1 ? 's' : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Exporter CSV
          </button>
          {canWriteStock && (
            <button type="button" onClick={() => navigate('/suppliers/new')} className="sup-new-btn">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau fournisseur
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total', value: nbTotal, bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
          { label: 'Actifs', value: nbActifs, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
          { label: 'Inactifs', value: nbInactifs, bg: '#f1f5f9', color: '#94a3b8',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg> },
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

      {/* Search */}
      <div style={{ position: 'relative', marginBottom: '14px', maxWidth: '360px', width: '100%' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher nom, ville, téléphone…"
          className="sup-input"
          style={{ paddingLeft: '34px' }}
        />
      </div>

      {/* Table (desktop) */}
      <div className="sup-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>
              {search ? 'Aucun fournisseur trouvé' : 'Aucun fournisseur enregistré'}
            </p>
            {canWriteStock && !search && (
              <button onClick={() => navigate('/suppliers/new')} style={{ marginTop: '10px', fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
                + Ajouter le premier fournisseur
              </button>
            )}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '580px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['Fournisseur', 'Adresse', 'Téléphone', 'Email', 'Statut'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i === 4 ? 'center' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="sup-row" onClick={() => navigate(`/suppliers/${s.id}`)}>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary)' }}>{s.nom}</span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>{s.adresse ?? '—'}</td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b', fontFamily: 'monospace' }}>{s.telephone ?? '—'}</td>
                  <td style={{ padding: '12px 16px', fontSize: '12px', color: '#64748b' }}>{s.email ?? '—'}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: s.statut === 'actif' ? '#dcfce7' : '#f1f5f9', color: s.statut === 'actif' ? '#16a34a' : '#94a3b8' }}>
                      {s.statut === 'actif' ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="sup-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucun fournisseur</p>
        ) : filtered.map((s) => (
          <div key={s.id} onClick={() => navigate(`/suppliers/${s.id}`)}
            style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary)' }}>{s.nom}</span>
                <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: s.statut === 'actif' ? '#dcfce7' : '#f1f5f9', color: s.statut === 'actif' ? '#16a34a' : '#94a3b8' }}>
                  {s.statut === 'actif' ? 'Actif' : 'Inactif'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
                {[s.adresse, s.telephone, s.email].filter(Boolean).join(' · ') || '—'}
              </p>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
          </div>
        ))}
      </div>
    </div>
  )
}
