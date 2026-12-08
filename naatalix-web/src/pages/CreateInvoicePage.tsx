import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'
import { useQuery, useMutation } from '@tanstack/react-query'
import { customersApi, invoicesApi, productsApi } from '@/lib/api'
import type { Customer, Product } from '@/lib/api'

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

export default function CreateInvoicePage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()

  const [clientSearch, setClientSearch]   = useState('')
  const [selectedClient, setSelectedClient] = useState<Customer | null>(null)
  const [showDropdown, setShowDropdown]   = useState(false)
  const [showProductPicker, setShowProductPicker] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [lines, setLines]                 = useState<LineItem[]>([emptyLine()])
  const [error, setError]                 = useState<string | null>(null)

  useEffect(() => {
    if (canWriteCommercial === false) navigate('/erp/invoices', { replace: true })
  }, [canWriteCommercial])

  const { data: clientsData } = useQuery({
    queryKey: ['customers-search', clientSearch],
    queryFn: () => customersApi.list({ search: clientSearch, limit: 10 }).then((r) => r.data),
    enabled: showDropdown,
  })
  const clients: Customer[] = clientsData?.data ?? []

  const { data: productsData } = useQuery({
    queryKey: ['products-picker', productSearch],
    queryFn: () => productsApi.list({ search: productSearch, statut: 'actif', limit: 50 }).then((r) => r.data),
    enabled: showProductPicker,
  })
  const pickerProducts: Product[] = productsData?.data ?? []

  function addProductAsLine(p: Product) {
    setLines((prev) => [
      ...prev.filter((l) => l.designation || l.unitPrice),
      { id: crypto.randomUUID(), designation: p.nom, qty: 1, unitPrice: p.prixUnitaire, discountPct: 0, taxPct: p.tauxTaxe ?? 18 },
    ])
    setShowProductPicker(false); setProductSearch('')
  }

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
      invoicesApi.create({
        customerId: selectedClient!.id,
        lines: lines
          .filter((l) => l.designation.trim())
          .map((l) => ({ designation: l.designation, quantite: l.qty, prixUnitaire: l.unitPrice, remisePct: l.discountPct, tauxTaxe: l.taxPct })),
      }),
    onSuccess: (res) => navigate(`/erp/invoices/${res.data.id}`, { replace: true }),
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Erreur lors de la création'),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedClient) { setError('Veuillez sélectionner un client'); return }
    const validLines = lines.filter((l) => l.designation.trim())
    if (!validLines.length) { setError('Ajoutez au moins une ligne'); return }
    setError(null)
    mutation.mutate()
  }

  if (!canWriteCommercial) return null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .ci-input, .ci-num {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .ci-num { width: auto; }
        .ci-input:focus, .ci-num:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .ci-line { background: #f8fafc; border: 1px solid #e9edf5; border-radius: 12px; padding: 14px; }
        .ci-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 16px; }
        .ci-line-grid { display: grid; grid-template-columns: 1fr auto auto auto auto; gap: 8px; align-items: end; margin-bottom: 8px; }
        .ci-line-qty input, .ci-line-pu input { width: 100% !important; box-sizing: border-box; }
        @media(max-width:1024px) {
          .ci-layout { flex-direction: column !important; }
          .ci-summary { width: 100% !important; position: static !important; }
        }
        @media(max-width:640px) {
          .ci-line-grid { grid-template-columns: 1fr auto auto !important; }
          .ci-line-net { display: none !important; }
        }
        @media(max-width:480px) {
          .ci-line-grid { grid-template-columns: 1fr 54px 86px !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button type="button" onClick={() => navigate('/erp/invoices')}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Commercial</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/erp/invoices')}>Factures</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouvelle</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,20px)', fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>Nouvelle facture</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="ci-layout" style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>

          {/* Left — Client + Lines */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Client */}
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>1. Client</p>
              <div style={{ position: 'relative' }}>
                {selectedClient ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--color-primary)', background: 'color-mix(in srgb, var(--color-primary) 6%, #fff)' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{selectedClient.nom}</span>
                    <button type="button" onClick={() => { setSelectedClient(null); setClientSearch('') }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '16px', lineHeight: 1 }}>×</button>
                  </div>
                ) : (
                  <div style={{ position: 'relative' }}>
                    <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input className="ci-input" style={{ paddingLeft: '32px' }}
                      placeholder="Rechercher un client…"
                      value={selectedClient ? (selectedClient as Customer).nom : clientSearch}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                      onChange={(e) => { setClientSearch(e.target.value); setSelectedClient(null); setShowDropdown(true) }} />
                    {showDropdown && clients.length > 0 && (
                      <ul style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: '4px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,.1)', maxHeight: '200px', overflowY: 'auto', listStyle: 'none', padding: '4px', margin: '4px 0 0' }}>
                        {clients.map((c) => (
                          <li key={c.id}>
                            <button type="button" onMouseDown={() => { setSelectedClient(c); setShowDropdown(false) }}
                              style={{ width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: '7px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = '#f8fafc' }}
                              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'none' }}>
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>{c.nom}</span>
                              {c.telephone && <span style={{ fontSize: '11px', color: '#94a3b8' }}>{c.telephone}</span>}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Lines */}
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>2. Lignes de la facture</p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setShowProductPicker(true)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    Depuis le catalogue
                  </button>
                  <button type="button" onClick={() => setLines((p) => [...p, emptyLine()])}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '8px', border: '1px solid var(--color-primary)', background: 'color-mix(in srgb, var(--color-primary) 8%, #fff)', fontSize: '12px', fontWeight: 600, color: 'var(--color-primary)', cursor: 'pointer' }}>
                    + Ligne manuelle
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {lines.map((line) => {
                  const netHT = line.qty * line.unitPrice * (1 - line.discountPct / 100)
                  return (
                    <div key={line.id} className="ci-line">
                      <div className="ci-line-grid">
                        <div>
                          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Désignation</label>
                          <input className="ci-input" style={{ padding: '7px 10px', fontSize: '12px' }} value={line.designation}
                            onChange={(e) => setLines((p) => p.map((l) => l.id === line.id ? { ...l, designation: e.target.value } : l))}
                            placeholder="Produit ou service" />
                        </div>
                        <div className="ci-line-qty">
                          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Qté</label>
                          <input type="number" min={1}
                            style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', textAlign: 'center', boxSizing: 'border-box' }}
                            value={line.qty} onChange={(e) => setLines((p) => p.map((l) => l.id === line.id ? { ...l, qty: Number(e.target.value) } : l))} />
                        </div>
                        <div className="ci-line-pu">
                          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>PU HT</label>
                          <input type="number" min={0}
                            style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', boxSizing: 'border-box' }}
                            value={line.unitPrice} onChange={(e) => setLines((p) => p.map((l) => l.id === line.id ? { ...l, unitPrice: Number(e.target.value) } : l))} />
                        </div>
                        <div className="ci-line-net" style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Net HT</div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmtFCFA(netHT)}</div>
                        </div>
                        <button type="button" onClick={() => setLines((p) => p.filter((l) => l.id !== line.id))}
                          disabled={lines.length === 1}
                          style={{ background: 'none', border: 'none', cursor: lines.length === 1 ? 'not-allowed' : 'pointer', color: '#ef4444', fontSize: '18px', lineHeight: 1, padding: '4px', opacity: lines.length === 1 ? 0.3 : 1 }}>×</button>
                      </div>
                      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                          Remise %
                          <input type="number" min={0} max={100}
                            style={{ width: '56px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', outline: 'none', textAlign: 'center' }}
                            value={line.discountPct} onChange={(e) => setLines((p) => p.map((l) => l.id === line.id ? { ...l, discountPct: Number(e.target.value) } : l))} />
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                          TVA %
                          <input type="number" min={0} max={100}
                            style={{ width: '56px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', outline: 'none', textAlign: 'center' }}
                            value={line.taxPct} onChange={(e) => setLines((p) => p.map((l) => l.id === line.id ? { ...l, taxPct: Number(e.target.value) } : l))} />
                        </label>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Right — Summary & Actions */}
          <div className="ci-summary" style={{ width: '280px', flexShrink: 0, position: 'sticky', top: '20px' }}>
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>3. Récapitulatif</p>

              {error && (
                <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fee2e2', border: '1px solid #fca5a5', color: '#b91c1c', fontSize: '12px', marginBottom: '12px' }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: '#64748b' }}>Sous-total HT</span>
                  <span style={{ fontWeight: 600, color: '#1e293b' }}>{fmtFCFA(totals.ht)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: '#64748b' }}>TVA</span>
                  <span style={{ fontWeight: 600, color: '#1e293b' }}>{fmtFCFA(totals.taxes)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: '10px', borderTop: '1px solid #e9edf5', marginTop: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Total TTC</span>
                  <span style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-primary)' }}>{fmtFCFA(totals.ttc)}</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button type="submit" disabled={mutation.isPending}
                  style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: mutation.isPending ? 'not-allowed' : 'pointer', opacity: mutation.isPending ? 0.7 : 1 }}>
                  {mutation.isPending ? 'Création…' : 'Créer la facture'}
                </button>
                <button type="button" onClick={() => navigate('/erp/invoices')}
                  style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Product picker modal */}
      {showProductPicker && (
        <div className="ci-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) { setShowProductPicker(false); setProductSearch('') } }}>
          <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 20px 60px rgba(0,0,0,.2)', width: '100%', maxWidth: '480px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #e9edf5' }}>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Choisir depuis le catalogue</h3>
              <button type="button" onClick={() => { setShowProductPicker(false); setProductSearch('') }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '20px', lineHeight: 1 }}>×</button>
            </div>
            <div style={{ padding: '12px 20px', borderBottom: '1px solid #e9edf5' }}>
              <div style={{ position: 'relative' }}>
                <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input autoFocus value={productSearch} onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Rechercher un produit…"
                  style={{ width: '100%', padding: '9px 12px 9px 32px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
              {pickerProducts.length === 0 ? (
                <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px' }}>
                  {productSearch ? 'Aucun produit trouvé.' : 'Chargement…'}
                </p>
              ) : pickerProducts.map((p) => (
                <button key={p.id} type="button" onClick={() => addProductAsLine(p)}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 12px', borderRadius: '10px', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = '#f8fafc' }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'none' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{p.nom}</span>
                      {(p as any).enRupture && <span style={{ fontSize: '10px', fontWeight: 700, background: '#fee2e2', color: '#ef4444', padding: '2px 6px', borderRadius: '4px' }}>Rupture</span>}
                    </div>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                      {p.reference && <span style={{ fontFamily: 'monospace', marginRight: '6px' }}>{p.reference}</span>}
                      {p.categorie}
                      {!(p as any).enRupture && (p as any).stockTotal !== undefined && <span style={{ marginLeft: '6px', color: '#16a34a' }}>Stock: {(p as any).stockTotal}</span>}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>{fmtFCFA(p.prixUnitaire)}</p>
                    <p style={{ margin: '1px 0 0', fontSize: '11px', color: '#94a3b8' }}>TVA {p.tauxTaxe ?? 18}%</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
