import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { stockApi, sitesApi } from '@/lib/api'
import type { StockItem } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const fmtNum = (v: number) =>
  Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const fmtFCFA = (n: number) => `${fmtNum(n)} FCFA`

function getStockStatus(quantite: number, seuil: number | null): 'low' | 'warn' | 'ok' | 'none' {
  if (seuil == null) return 'none'
  if (quantite < seuil) return 'low'
  if (quantite <= seuil * 1.25) return 'warn'
  return 'ok'
}

const STOCK_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  low:  { bg: '#fee2e2', color: '#ef4444', label: 'Critique' },
  warn: { bg: '#fef9c3', color: '#d97706', label: 'Faible' },
  ok:   { bg: '#dcfce7', color: '#16a34a', label: 'Normal' },
  none: { bg: '#f1f5f9', color: '#94a3b8', label: '—' },
}

export default function StockOverviewPage() {
  const navigate = useNavigate()
  const { isPro, canWriteStock } = usePermissions()
  const qc = useQueryClient()

  const [lowOnly, setLowOnly] = useState(false)
  const [showInventaire, setShowInventaire] = useState(false)
  const [invSiteId, setInvSiteId] = useState<number>(0)
  const [invQuantites, setInvQuantites] = useState<Record<number, number>>({})

  const { data: stockData, isLoading } = useQuery({
    queryKey: ['stock'],
    queryFn: () => stockApi.list({ limit: 200 }).then((r) => r.data),
  })
  const { data: valuation } = useQuery({
    queryKey: ['stock-valuation'],
    queryFn: () => stockApi.getValuation().then((r) => r.data),
    enabled: isPro,
  })
  const { data: alerts } = useQuery({
    queryKey: ['stock-alerts'],
    queryFn: () => stockApi.getAlerts().then((r) => r.data),
    enabled: isPro,
  })
  const { data: sites = [] } = useQuery({
    queryKey: ['sites'],
    queryFn: () => sitesApi.list().then((r) => r.data),
    enabled: showInventaire,
  })

  const inventaireMutation = useMutation({
    mutationFn: () =>
      stockApi.recordInventaire({
        siteId: invSiteId,
        lignes: Object.entries(invQuantites).map(([productId, quantite]) => ({
          productId: Number(productId), quantite,
        })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock'] })
      qc.invalidateQueries({ queryKey: ['stock-valuation'] })
      qc.invalidateQueries({ queryKey: ['stock-alerts'] })
      setShowInventaire(false)
      setInvQuantites({})
    },
  })

  const items: StockItem[] = stockData?.data ?? []
  const lowStockCount = alerts?.length ?? 0

  function openInventaire() {
    const initial: Record<number, number> = {}
    items.forEach((item) => { initial[item.productId] = item.quantite })
    setInvQuantites(initial)
    setShowInventaire(true)
  }

  const visibleItems = useMemo(() => {
    if (!lowOnly) return items
    return items.filter((item) => item.seuilAlerte != null && item.quantite < item.seuilAlerte)
  }, [items, lowOnly])

  const handleExport = async () => {
    try {
      const res = await stockApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'stock.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: '24px' }}>
      <style>{`
        .sk-row:hover { background: #f8fafc; }
        .sk-row { transition: background 0.12s; }
        .sk-input { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; font-size: 13px; color: #334155; outline: none; box-sizing: border-box; font-family: inherit; }
        .sk-input:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent); }
        .sk-num-input { width: 88px; padding: 6px 10px; border-radius: 7px; border: 1px solid #e2e8f0; background: #f8fafc; font-size: 13px; color: #334155; outline: none; text-align: right; box-sizing: border-box; }
        .sk-num-input:focus { border-color: var(--color-primary); background: #fff; }
        @media(max-width:640px) { .sk-table-wrap { display:none; } .sk-cards { display:flex !important; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1e293b' }}>Gestion du Stock</h1>
            <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#d97706' }}>Pro+</span>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
            {items.length} référence{items.length > 1 ? 's' : ''}
            {lowStockCount > 0 && <span style={{ color: '#ef4444', fontWeight: 600 }}> · {lowStockCount} en alerte</span>}
          </p>
        </div>
        {canWriteStock && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={handleExport}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Exporter CSV
            </button>
            <button
              type="button" onClick={openInventaire}
              style={{ padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Inventaire
            </button>
            <button
              type="button" onClick={() => navigate('/stock/movements/new')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau mouvement
            </button>
          </div>
        )}
      </div>

      {/* Stat cards */}
      {isPro ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: '12px', marginBottom: '20px' }}>
          {[
            { label: 'Références actives', value: valuation ? fmtNum(valuation.nombreReferences) : '…', bg: '#f0f4ff', color: '#5f5ba4',
              icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg> },
            { label: 'Unités en stock', value: valuation ? fmtNum(valuation.quantiteTotale) : '…', bg: '#eff6ff', color: '#3b82f6',
              icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg> },
            { label: 'Valeur totale', value: valuation ? fmtFCFA(valuation.valeurTotale) : '…', bg: '#dcfce7', color: '#16a34a', small: true,
              icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
            { label: 'Alertes stock', value: String(lowStockCount), bg: lowStockCount > 0 ? '#fee2e2' : '#f1f5f9', color: lowStockCount > 0 ? '#ef4444' : '#94a3b8',
              icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> },
          ].map((s) => (
            <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {s.icon}
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: (s as any).small ? '13px' : '22px', fontWeight: 800, color: '#1e293b', lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</p>
                <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 20px', marginBottom: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
            Les indicateurs de valorisation et les alertes de seuil sont disponibles à partir du plan{' '}
            <strong style={{ color: 'var(--color-primary)' }}>Pro</strong>.
          </p>
        </div>
      )}

      {/* Alert banner */}
      {lowStockCount > 0 && (
        <button
          type="button"
          onClick={() => setLowOnly((prev) => !prev)}
          style={{ width: '100%', marginBottom: '14px', padding: '12px 16px', borderRadius: '12px', background: '#fee2e2', border: '1px solid rgba(239,68,68,0.3)', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', cursor: 'pointer', textAlign: 'left' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span style={{ fontSize: '13px', fontWeight: 700 }}>
              {lowStockCount} produit{lowStockCount > 1 ? 's' : ''} sous le seuil d'alerte
            </span>
          </div>
          <span style={{ fontSize: '12px', fontWeight: 600, textDecoration: 'underline', whiteSpace: 'nowrap' }}>
            {lowOnly ? 'Afficher tout' : 'Filtrer ces produits'}
          </span>
        </button>
      )}

      {/* Table (desktop) */}
      <div className="sk-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : visibleItems.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucun article en stock</p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '680px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['Produit', 'Référence', 'Quantité', 'Seuil', 'Statut', 'Coût unitaire', 'Valeur totale'].map((h, i) => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: i >= 2 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => {
                const valeur = item.valeurStock ?? item.quantite * item.coutMoyenPondere
                const status = getStockStatus(item.quantite, item.seuilAlerte)
                const badge = STOCK_BADGE[status]
                return (
                  <tr key={item.id} className="sk-row">
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                      {item.product?.nom ?? `Produit #${item.productId}`}
                    </td>
                    <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '11px', color: '#94a3b8' }}>
                      {item.product?.reference ?? '—'}
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: status === 'low' ? '#ef4444' : '#1e293b', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtNum(item.quantite)}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {item.seuilAlerte != null ? fmtNum(item.seuilAlerte) : '—'}
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      {status !== 'none' && (
                        <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', color: '#64748b', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtFCFA(item.coutMoyenPondere)}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {fmtFCFA(valeur)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="sk-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : visibleItems.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucun article en stock</p>
        ) : visibleItems.map((item) => {
          const valeur = item.valeurStock ?? item.quantite * item.coutMoyenPondere
          const status = getStockStatus(item.quantite, item.seuilAlerte)
          const badge = STOCK_BADGE[status]
          return (
            <div key={item.id}
              style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{item.product?.nom ?? `Produit #${item.productId}`}</span>
                  {status !== 'none' && (
                    <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
                  Qté : <strong style={{ color: '#1e293b' }}>{fmtNum(item.quantite)}</strong> · {fmtFCFA(valeur)}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Modal inventaire */}
      {showInventaire && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setShowInventaire(false) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '20px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '640px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px 16px', borderBottom: '1px solid #e9edf5' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>Saisie d'inventaire</h2>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>Corrigez les quantités réelles par produit</p>
              </div>
              <button onClick={() => setShowInventaire(false)}
                style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '16px' }}>
                ×
              </button>
            </div>

            {/* Site selector */}
            <div style={{ padding: '14px 24px', borderBottom: '1px solid #e9edf5' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Site / Entrepôt</label>
              <select
                value={invSiteId}
                onChange={(e) => setInvSiteId(Number(e.target.value))}
                className="sk-input"
                style={{ maxWidth: '280px' }}>
                <option value={0}>— Sélectionner un site —</option>
                {(sites as any[]).map((s: any) => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </select>
            </div>

            {/* Table produits */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 24px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e9edf5' }}>
                    {['Produit', 'Stock actuel', 'Quantité réelle'].map((h, i) => (
                      <th key={h} style={{ padding: '10px 0', textAlign: i > 0 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.productId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 0', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                        {item.product?.nom ?? `Produit #${item.productId}`}
                      </td>
                      <td style={{ padding: '10px 0', textAlign: 'right', fontSize: '13px', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtNum(item.quantite)}
                      </td>
                      <td style={{ padding: '10px 0', textAlign: 'right' }}>
                        <input
                          type="number" min={0}
                          value={invQuantites[item.productId] ?? item.quantite}
                          onChange={(e) => setInvQuantites((prev) => ({ ...prev, [item.productId]: Number(e.target.value) }))}
                          className="sk-num-input"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderTop: '1px solid #e9edf5' }}>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>{items.length} produit{items.length > 1 ? 's' : ''}</p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => setShowInventaire(false)}
                  style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                  Annuler
                </button>
                <button
                  onClick={() => inventaireMutation.mutate()}
                  disabled={inventaireMutation.isPending || !invSiteId}
                  style={{ padding: '9px 22px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: inventaireMutation.isPending || !invSiteId ? 'not-allowed' : 'pointer', opacity: inventaireMutation.isPending || !invSiteId ? 0.6 : 1 }}>
                  {inventaireMutation.isPending ? 'Enregistrement…' : 'Valider l\'inventaire'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
