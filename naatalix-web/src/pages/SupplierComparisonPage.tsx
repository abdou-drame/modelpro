import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { productsApi, profitabilityApi } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import UpgradePrompt from '@/components/UpgradePrompt'

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

export default function SupplierComparisonPage() {
  const { isPro } = usePermissions()
  const [productId, setProductId] = useState<number | null>(null)

  const { data: productsData } = useQuery({
    queryKey: ['products-all'],
    queryFn: () => productsApi.list({ limit: 200 }).then((r) => r.data),
  })

  const { data: comparison, isLoading: loadingCmp, error: cmpError } = useQuery({
    queryKey: ['supplier-comparison', productId],
    queryFn: () => profitabilityApi.supplierComparison({ productId: productId! }).then((r) => r.data),
    enabled: !!productId,
    retry: false,
  })

  if (!isPro) {
    return (
      <UpgradePrompt
        feature="Comparatif fournisseurs"
        description="Comparez les prix de vos fournisseurs pour chaque produit afin d'optimiser vos coûts d'achat et maximiser vos marges."
      />
    )
  }

  const productList = (productsData?.data ?? []) as any[]
  const fournisseurs = (comparison as any)?.fournisseurs ?? []
  const moinsCher   = (comparison as any)?.moinsCher ?? null
  const produit     = (comparison as any)?.product ?? null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .sc-row:hover { background: #f8fafc !important; }
        .sc-select:focus { border-color: var(--color-primary) !important; outline: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 10%, transparent); }
      `}</style>

      {/* Header */}
      <div style={{ padding: 'clamp(14px,3vw,20px) clamp(12px,3vw,24px)', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,18px)', fontWeight: 800, color: '#1e293b' }}>Comparatif fournisseurs</h1>
            <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
          </div>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>Comparez les prix d'achat de vos fournisseurs par produit</p>
        </div>
      </div>

      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '960px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>

        {/* Sélecteur de produit */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '8px' }}>
            Produit / service à analyser
          </label>
          <select
            className="sc-select"
            value={productId ?? ''}
            onChange={(e) => setProductId(e.target.value ? Number(e.target.value) : null)}
            style={{ width: '100%', maxWidth: '480px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', color: '#334155', cursor: 'pointer', fontFamily: 'inherit' }}>
            <option value="">— Sélectionner un produit —</option>
            {productList.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.nom}{p.reference ? ` · ${p.reference}` : ''}
              </option>
            ))}
          </select>
          {productList.length === 0 && (
            <p style={{ margin: '8px 0 0', fontSize: '11px', color: '#94a3b8' }}>
              Aucun produit dans le catalogue. Ajoutez-en dans la section Catalogue.
            </p>
          )}
        </div>

        {/* Loading */}
        {loadingCmp && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '56px', gap: '12px', color: '#94a3b8', fontSize: '13px' }}>
            <div style={{ width: '28px', height: '28px', borderRadius: '50%', border: '3px solid #e9edf5', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            Chargement…
          </div>
        )}

        {/* Erreur 400 — pas de productId */}
        {cmpError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '16px 20px', fontSize: '13px', color: '#dc2626' }}>
            {(cmpError as any)?.response?.data?.error ?? 'Impossible de charger la comparaison.'}
          </div>
        )}

        {/* Résultats */}
        {comparison && !loadingCmp && (
          <>
            {fournisseurs.length === 0 ? (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '48px 24px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: '12px' }}>
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
                </svg>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#64748b' }}>
                  Aucun fournisseur lié à ce produit
                </p>
                <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                  Allez dans Fournisseurs → fiche fournisseur → onglet Produits pour associer un prix d'achat.
                </p>
              </div>
            ) : (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>

                {/* En-tête tableau */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#1e293b' }}>
                      {produit?.nom}
                    </h2>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
                      {fournisseurs.length} fournisseur{fournisseurs.length > 1 ? 's' : ''} trouvé{fournisseurs.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  {moinsCher && (
                    <div style={{ padding: '8px 16px', borderRadius: '12px', background: '#dcfce7', border: '1px solid #bbf7d0' }}>
                      <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Meilleur prix</p>
                      <p style={{ margin: '2px 0 0', fontSize: '18px', fontWeight: 900, color: '#15803d', fontFamily: 'monospace' }}>{fmtFCFA(moinsCher.prixAchat)}</p>
                      <p style={{ margin: '1px 0 0', fontSize: '11px', color: '#16a34a' }}>{moinsCher.supplier?.nom}</p>
                    </div>
                  )}
                </div>

                {/* Tableau */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc' }}>
                        <th style={thStyle}>Fournisseur</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Prix d'achat</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Écart vs meilleur</th>
                        <th style={thStyle}>Statut</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>Réf. interne</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fournisseurs.map((f: any, i: number) => {
                        const isBest = moinsCher && f.supplier?.id === moinsCher.supplier?.id
                        const ecart  = moinsCher && !isBest
                          ? ((f.prixAchat - moinsCher.prixAchat) / moinsCher.prixAchat) * 100
                          : 0
                        return (
                          <tr key={f.id} className="sc-row" style={{ background: isBest ? 'color-mix(in srgb, #dcfce7 35%, #fff)' : '#fff', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                            <td style={{ padding: '14px 12px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontWeight: isBest ? 700 : 500, color: '#1e293b' }}>{f.supplier?.nom ?? '—'}</span>
                                {isBest && (
                                  <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#16a34a', color: '#fff', flexShrink: 0 }}>
                                    Moins cher
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '14px 12px', textAlign: 'right', fontWeight: 700, fontFamily: 'monospace', color: isBest ? '#15803d' : '#1e293b' }}>
                              {fmtFCFA(f.prixAchat)}
                            </td>
                            <td style={{ padding: '14px 12px', textAlign: 'right', fontWeight: 600, color: isBest ? '#94a3b8' : '#dc2626' }}>
                              {isBest ? '—' : `+${ecart.toFixed(1)} %`}
                            </td>
                            <td style={{ padding: '14px 12px', fontSize: '12px', color: '#64748b' }}>
                              {f.supplier?.statut ?? '—'}
                            </td>
                            <td style={{ padding: '14px 12px', textAlign: 'right', fontSize: '12px', color: '#94a3b8', fontFamily: 'monospace' }}>
                              {f.referenceInterne ?? '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Économie potentielle */}
                {fournisseurs.length > 1 && moinsCher && (
                  <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                      Économie potentielle max : <strong style={{ color: '#15803d' }}>{fmtFCFA(fournisseurs[fournisseurs.length - 1].prixAchat - moinsCher.prixAchat)}</strong> / unité en choisissant {moinsCher.supplier?.nom}
                    </p>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Placeholder si aucun produit sélectionné */}
        {!productId && !loadingCmp && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '64px 24px', gap: '12px', color: '#94a3b8', textAlign: 'center' }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
            </svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>Sélectionnez un produit pour voir la comparaison</p>
            <p style={{ margin: 0, fontSize: '12px' }}>Les prix d'achat proviennent des fiches fournisseurs</p>
          </div>
        )}

      </div>
    </div>
  )
}

const thStyle: React.CSSProperties = {
  padding: '10px 12px',
  textAlign: 'left',
  fontSize: '11px',
  fontWeight: 700,
  color: '#94a3b8',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  borderBottom: '2px solid #f1f5f9',
}
