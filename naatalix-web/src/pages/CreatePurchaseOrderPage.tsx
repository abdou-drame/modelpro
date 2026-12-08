import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'
import { useQuery, useMutation } from '@tanstack/react-query'
import { suppliersApi, sitesApi, purchaseOrdersApi } from '@/lib/api'

interface LineItem {
  id: string
  designation: string
  qty: number
  unitPrice: number
  discountPct: number
  taxPct: number
}

const emptyLine = (): LineItem => ({
  id: crypto.randomUUID(),
  designation: '',
  qty: 1,
  unitPrice: 0,
  discountPct: 0,
  taxPct: 18,
})

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

export default function CreatePurchaseOrderPage() {
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()

  const [supplierId, setSupplierId]     = useState<number | ''>('')
  const [siteId, setSiteId]             = useState<number | ''>('')
  const [dateEcheance, setDateEcheance] = useState('')
  const [notes, setNotes]               = useState('')
  const [lines, setLines]               = useState<LineItem[]>([emptyLine()])
  const [error, setError]               = useState<string | null>(null)

  useEffect(() => {
    if (canWriteStock === false) navigate('/purchase-orders', { replace: true })
  }, [canWriteStock, navigate])

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: () => suppliersApi.list({ limit: 200 }).then((r) => r.data),
  })
  const { data: sitesData } = useQuery({
    queryKey: ['sites-list'],
    queryFn: () => sitesApi.list().then((r) => r.data),
  })

  const suppliers = suppliersData?.data ?? []
  const sites     = (sitesData as any)?.data ?? sitesData ?? []

  const totals = useMemo(() => {
    let ht = 0, taxes = 0
    for (const l of lines) {
      const lineHT = l.qty * l.unitPrice * (1 - l.discountPct / 100)
      ht    += lineHT
      taxes += lineHT * (l.taxPct / 100)
    }
    return { ht, taxes, ttc: ht + taxes }
  }, [lines])

  const mutation = useMutation({
    mutationFn: () =>
      purchaseOrdersApi.create({
        supplierId: supplierId as number,
        siteId: siteId || undefined,
        dateEcheance: dateEcheance || undefined,
        notes: notes || undefined,
        lines: lines
          .filter((l) => l.designation.trim())
          .map((l) => ({
            designation: l.designation,
            quantite: l.qty,
            prixUnitaire: l.unitPrice,
            remisePct: l.discountPct,
            tauxTaxe: l.taxPct,
          })),
      }),
    onSuccess: (res) => navigate(`/purchase-orders/${res.data.id}`, { replace: true }),
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Erreur lors de la création'),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!supplierId) { setError('Veuillez sélectionner un fournisseur'); return }
    const validLines = lines.filter((l) => l.designation.trim())
    if (!validLines.length) { setError('Ajoutez au moins une ligne'); return }
    setError(null)
    mutation.mutate()
  }

  function updateLine(id: string, key: keyof LineItem, value: string | number) {
    setLines((prev) => prev.map((l) => l.id === id ? { ...l, [key]: value } : l))
  }

  if (!canWriteStock) return null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .cpo-input, .cpo-select, .cpo-textarea {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .cpo-textarea { resize: vertical; }
        .cpo-input:focus, .cpo-select:focus, .cpo-textarea:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .cpo-input-sm {
          width: 100%; padding: 7px 10px; border-radius: 7px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 12px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit;
        }
        .cpo-input-sm:focus { border-color: var(--color-primary); }
        .cpo-grid-4 { display: grid; grid-template-columns: repeat(4,1fr); gap: 8px; }
        .cpo-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        @media(max-width:480px) {
          .cpo-grid-4 { grid-template-columns: repeat(2,1fr); }
          .cpo-grid-2 { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button type="button" onClick={() => navigate('/purchase-orders')}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/purchase-orders')}>Bons de commande</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouveau</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,20px)', fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>Nouveau bon de commande</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'row', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Left col */}
        <div style={{ flex: '1 1 480px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Fournisseur */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Fournisseur & paramètres</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Fournisseur *</label>
                <select className="cpo-select" value={supplierId} onChange={(e) => setSupplierId(Number(e.target.value) || '')} required>
                  <option value="">Sélectionner un fournisseur…</option>
                  {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                </select>
              </div>
              <div className="cpo-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Site de livraison</label>
                  <select className="cpo-select" value={siteId} onChange={(e) => setSiteId(Number(e.target.value) || '')}>
                    <option value="">Aucun</option>
                    {sites.map((s: any) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Date d'échéance</label>
                  <input type="date" className="cpo-input" value={dateEcheance} onChange={(e) => setDateEcheance(e.target.value)} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Notes</label>
                <textarea className="cpo-textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Instructions de livraison, références…" />
              </div>
            </div>
          </div>

          {/* Lignes */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Lignes de commande</p>
              <button type="button" onClick={() => setLines((p) => [...p, emptyLine()])}
                style={{ fontSize: '12px', color: 'var(--color-primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                + Ajouter
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {lines.map((line) => (
                <div key={line.id} style={{ border: '1px solid #e9edf5', borderRadius: '12px', padding: '14px', background: '#f8fafc' }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                    <input className="cpo-input" style={{ flex: 1 }} placeholder="Désignation du produit / article"
                      value={line.designation}
                      onChange={(e) => updateLine(line.id, 'designation', e.target.value)} />
                    <button type="button"
                      onClick={() => setLines((p) => p.filter((l) => l.id !== line.id))}
                      disabled={lines.length === 1}
                      style={{ fontSize: '12px', color: '#ef4444', background: 'none', border: 'none', cursor: lines.length === 1 ? 'not-allowed' : 'pointer', opacity: lines.length === 1 ? 0.4 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                      Retirer
                    </button>
                  </div>
                  <div className="cpo-grid-4" style={{ marginBottom: '8px' }}>
                    {[
                      { label: 'Qté',          key: 'qty',         min: 1   },
                      { label: 'PU HT (FCFA)',  key: 'unitPrice',   min: 0   },
                      { label: 'Remise %',      key: 'discountPct', min: 0   },
                      { label: 'TVA %',         key: 'taxPct',      min: 0   },
                    ].map(({ label, key, min }) => (
                      <div key={key}>
                        <label style={{ display: 'block', fontSize: '10px', color: '#94a3b8', fontWeight: 600, marginBottom: '4px' }}>{label}</label>
                        <input type="number" min={min} className="cpo-input-sm"
                          value={(line as any)[key]}
                          onChange={(e) => updateLine(line.id, key as keyof LineItem, Number(e.target.value))} />
                      </div>
                    ))}
                  </div>
                  <p style={{ margin: 0, fontSize: '11px', textAlign: 'right', color: '#64748b' }}>
                    Net HT : <strong style={{ color: '#1e293b' }}>{fmtFCFA(line.qty * line.unitPrice * (1 - line.discountPct / 100))}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right col — recap */}
        <div style={{ width: '280px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '16px', position: 'sticky', top: '24px' }}>
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Récapitulatif</p>

            {error && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fee2e2', border: '1px solid #fca5a5', color: '#b91c1c', fontSize: '12px', marginBottom: '12px' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#94a3b8' }}>Sous-total HT</span>
                <span style={{ color: '#1e293b' }}>{fmtFCFA(totals.ht)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#94a3b8' }}>TVA</span>
                <span style={{ color: '#1e293b' }}>{fmtFCFA(totals.taxes)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, paddingTop: '10px', borderTop: '1px solid #e9edf5' }}>
                <span style={{ color: '#1e293b' }}>Total TTC</span>
                <span style={{ color: 'var(--color-primary)' }}>{fmtFCFA(totals.ttc)}</span>
              </div>
            </div>

            <button type="submit" disabled={mutation.isPending}
              style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: mutation.isPending ? 'not-allowed' : 'pointer', opacity: mutation.isPending ? 0.7 : 1, marginBottom: '8px' }}>
              {mutation.isPending ? 'Création…' : 'Créer le bon de commande'}
            </button>
            <button type="button" onClick={() => navigate('/purchase-orders')}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Annuler
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
