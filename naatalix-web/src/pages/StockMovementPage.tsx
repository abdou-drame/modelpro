import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { productsApi, sitesApi, stockApi } from '@/lib/api'
import type { CreateMovementPayload } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type MovementType = 'entree' | 'sortie' | 'ajustement'

const MOVEMENT_TYPES: { id: MovementType; label: string; desc: string; bg: string; color: string; activeBg: string }[] = [
  { id: 'entree',     label: 'Entrée',      desc: 'Réception de stock',      bg: '#f0fdf4', color: '#16a34a', activeBg: '#16a34a' },
  { id: 'sortie',     label: 'Sortie',      desc: 'Expédition / Utilisation', bg: '#fff7ed', color: '#d97706', activeBg: '#d97706' },
  { id: 'ajustement',label: 'Ajustement',  desc: 'Correction inventaire',    bg: '#eff6ff', color: '#3b82f6', activeBg: '#3b82f6' },
]

const fmtNum = (v: number) =>
  Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const fmtFCFA = (n: number) => `${fmtNum(n)} FCFA`

export default function StockMovementPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { canWriteStock } = usePermissions()

  const [type, setType] = useState<MovementType>('sortie')
  const [productId, setProductId] = useState<number | ''>('')
  const [siteId, setSiteId] = useState<number | ''>('')
  const [quantite, setQuantite] = useState(1)
  const [motif, setMotif] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)

  useEffect(() => {
    if (canWriteStock === false) navigate('/stock', { replace: true })
  }, [canWriteStock, navigate])

  const { data: productsData } = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.list({ limit: 200, statut: 'actif' }).then((r) => r.data),
  })
  const { data: sitesData } = useQuery({
    queryKey: ['sites'],
    queryFn: () => sitesApi.list().then((r) => r.data),
  })
  const { data: stockData } = useQuery({
    queryKey: ['stock'],
    queryFn: () => stockApi.list({ limit: 200 }).then((r) => r.data),
  })

  const products = productsData?.data ?? []
  const sites = sitesData ?? []
  const stockItems = stockData?.data ?? []

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId),
    [products, productId],
  )
  const currentStockItem = useMemo(
    () => productId && siteId
      ? stockItems.find((s) => s.productId === productId && s.siteId === siteId)
      : undefined,
    [stockItems, productId, siteId],
  )

  const currentQty = currentStockItem?.quantite ?? 0
  const coutMoyen = currentStockItem?.coutMoyenPondere ?? selectedProduct?.prixUnitaire ?? 0

  const stockAfter =
    type === 'sortie' ? currentQty - quantite :
    type === 'entree' ? currentQty + quantite :
    quantite

  const isNegativeStock = type === 'sortie' && stockAfter < 0

  const mutation = useMutation({
    mutationFn: (payload: CreateMovementPayload) => stockApi.createMovement(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock'] })
      queryClient.invalidateQueries({ queryKey: ['stock-valuation'] })
      queryClient.invalidateQueries({ queryKey: ['stock-alerts'] })
      navigate('/stock')
    },
    onError: (err: any) => {
      setServerError(err?.response?.data?.error ?? 'Une erreur est survenue.')
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!productId || !siteId) return
    setServerError(null)
    mutation.mutate({
      productId: productId as number,
      siteId: siteId as number,
      type,
      quantite,
      coutUnitaire: type === 'entree' ? coutMoyen : undefined,
      motif: motif.trim() || undefined,
    })
  }

  if (!canWriteStock) return null

  const activeMeta = MOVEMENT_TYPES.find((m) => m.id === type)!

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: '24px' }}>
      <style>{`
        .sm-input, .sm-select, .sm-textarea {
          width: 100%; padding: 10px 12px; border-radius: 9px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .sm-textarea { resize: vertical; }
        .sm-input:focus, .sm-select:focus, .sm-textarea:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .sm-input:disabled { background: #f8fafc; color: #94a3b8; }
        .sm-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .sm-grid-3 { display: grid; grid-template-columns: repeat(3,1fr); gap: 10px; }
        @media(max-width:500px) {
          .sm-grid-2 { grid-template-columns: 1fr; }
          .sm-grid-3 { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button
          type="button"
          onClick={() => navigate('/stock')}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Stock</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouveau mouvement</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1e293b', lineHeight: 1.1 }}>Mouvement de stock</h1>
        </div>
      </div>

      <div style={{ maxWidth: '640px', width: '100%', margin: '0 auto' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Type de mouvement */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Type de mouvement</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {MOVEMENT_TYPES.map((t) => {
                const checked = type === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setType(t.id)}
                    style={{
                      padding: '14px 10px',
                      borderRadius: '12px',
                      border: checked ? `2px solid ${t.activeBg}` : '1.5px solid #e2e8f0',
                      background: checked ? `${t.bg}` : '#fafafa',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '5px',
                      transition: 'all 0.15s',
                    }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: checked ? t.activeBg : '#475569' }}>{t.label}</span>
                    <span style={{ fontSize: '10px', color: checked ? t.color : '#94a3b8', fontWeight: 500 }}>{t.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Produit + Site */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Produit & Site</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Produit *</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(Number(e.target.value) || '')}
                  required
                  className="sm-select">
                  <option value="">— Sélectionner —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.nom}{p.reference ? ` (${p.reference})` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Site *</label>
                <select
                  value={siteId}
                  onChange={(e) => setSiteId(Number(e.target.value) || '')}
                  required
                  className="sm-select">
                  <option value="">— Sélectionner —</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Stock actuel */}
            {productId && siteId && (
              <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e9edf5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Stock actuel sur ce site</span>
                <span style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>
                  {fmtNum(currentQty)}{selectedProduct?.unite ? ` ${selectedProduct.unite}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Quantité */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Quantité & Coût</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Quantité *</label>
                <input
                  type="number"
                  min={type === 'ajustement' ? undefined : 1}
                  value={quantite}
                  onChange={(e) => setQuantite(Number(e.target.value) || 0)}
                  required
                  className="sm-input"
                  style={{ borderColor: isNegativeStock ? '#ef4444' : undefined, textAlign: 'right' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                  Coût unitaire (FCFA){type === 'entree' ? ' *' : ''}
                </label>
                <input
                  type="text"
                  value={coutMoyen ? fmtFCFA(coutMoyen) : '—'}
                  disabled
                  className="sm-input"
                  style={{ textAlign: 'right' }}
                />
              </div>
            </div>

            {/* Stock après simulation */}
            {productId && siteId && (
              <div style={{ marginTop: '12px', padding: '10px 14px', borderRadius: '10px', background: isNegativeStock ? '#fee2e2' : '#f0fdf4', border: `1px solid ${isNegativeStock ? 'rgba(239,68,68,0.3)' : 'rgba(22,163,74,0.2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', color: isNegativeStock ? '#b91c1c' : '#16a34a', fontWeight: 600 }}>Stock après mouvement</span>
                <span style={{ fontSize: '15px', fontWeight: 800, color: isNegativeStock ? '#ef4444' : '#16a34a' }}>
                  {fmtNum(stockAfter)}{selectedProduct?.unite ? ` ${selectedProduct.unite}` : ''}
                </span>
              </div>
            )}

            {/* Alerte stock négatif */}
            {isNegativeStock && (
              <div style={{ marginTop: '10px', padding: '12px 14px', borderRadius: '10px', background: '#fee2e2', border: '1px solid rgba(239,68,68,0.3)', color: '#b91c1c', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '1px' }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                <div>
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: 700 }}>Attention : stock négatif après mouvement</p>
                  <p style={{ margin: '3px 0 0', fontSize: '12px' }}>
                    La quantité demandée ({quantite}) dépasse le stock disponible ({currentQty}).
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>Notes / Motif</label>
            <textarea
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={3}
              placeholder="Ex : Livraison urgente client, ajustement inventaire…"
              className="sm-textarea"
            />
          </div>

          {serverError && (
            <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fee2e2', border: '1px solid #fca5a5', color: '#b91c1c', fontSize: '13px' }}>
              {serverError}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingBottom: '8px' }}>
            <button type="button" onClick={() => navigate('/stock')}
              style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Annuler
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || !productId || !siteId}
              style={{ padding: '10px 24px', borderRadius: '10px', border: 'none', background: activeMeta.activeBg, color: '#fff', fontSize: '13px', fontWeight: 700, cursor: mutation.isPending || !productId || !siteId ? 'not-allowed' : 'pointer', opacity: mutation.isPending || !productId || !siteId ? 0.65 : 1, display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              {mutation.isPending ? 'Enregistrement…' : (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><polyline points="20 6 9 17 4 12"/></svg>
                  Enregistrer le mouvement
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
