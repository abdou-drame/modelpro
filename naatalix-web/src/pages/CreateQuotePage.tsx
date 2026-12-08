import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'
import { useQuery, useMutation } from '@tanstack/react-query'
import { customersApi, quotesApi, productsApi } from '@/lib/api'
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

export default function CreateQuotePage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()

  const [clientSearch, setClientSearch]   = useState('')
  const [selectedClient, setSelectedClient] = useState<Customer | null>(null)
  const [showDropdown, setShowDropdown]   = useState(false)
  const [showProductPicker, setShowProductPicker] = useState(false)
  const [productSearch, setProductSearch] = useState('')
  const [validityDate, setValidityDate]   = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() + 1); return d.toISOString().split('T')[0]
  })
  const [lines, setLines] = useState<LineItem[]>([emptyLine()])

  useEffect(() => {
    if (canWriteCommercial === false) navigate('/erp/quotes', { replace: true })
  }, [canWriteCommercial])

  const { data: clientsData } = useQuery({
    queryKey: ['customers-search', clientSearch],
    queryFn: () => customersApi.list({ q: clientSearch, limit: 10 }).then((r) => r.data),
    enabled: clientSearch.length >= 2,
  })
  const clientSuggestions: Customer[] = clientsData?.data ?? []

  const { data: productsData } = useQuery({
    queryKey: ['products-picker', productSearch],
    queryFn: () => productsApi.list({ search: productSearch, statut: 'actif', limit: 50 }).then((r) => r.data),
    enabled: showProductPicker,
  })
  const pickerProducts: Product[] = productsData?.data ?? []

  const createMutation = useMutation({
    mutationFn: (payload: Parameters<typeof quotesApi.create>[0]) => quotesApi.create(payload),
  })

  const totals = useMemo(() => {
    let subtotalHT = 0, totalDiscount = 0, totalTax = 0
    for (const l of lines) {
      const gross = l.qty * l.unitPrice
      const disc  = Math.round((gross * l.discountPct) / 100)
      const netHT = gross - disc
      const tax   = Math.round((netHT * l.taxPct) / 100)
      subtotalHT   += gross
      totalDiscount += disc
      totalTax      += tax
    }
    return { subtotalHT, totalDiscount, totalTax, totalTTC: subtotalHT - totalDiscount + totalTax }
  }, [lines])

  function updateLine(id: string, field: keyof LineItem, value: string | number) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, [field]: value } : l)))
  }

  function addProductAsLine(p: Product) {
    setLines((prev) => [...prev, { id: crypto.randomUUID(), designation: p.nom, qty: 1, unitPrice: p.prixUnitaire, discountPct: 0, taxPct: p.tauxTaxe ?? 18 }])
    setShowProductPicker(false); setProductSearch('')
  }

  function buildPayload() {
    if (!selectedClient) return null
    const validLines = lines.filter((l) => l.designation.trim())
    if (!validLines.length) return null
    return {
      customerId: selectedClient.id,
      lines: validLines.map((l) => ({ designation: l.designation, quantite: l.qty, prixUnitaire: Math.round(l.unitPrice * (1 - l.discountPct / 100)), tva: l.taxPct })),
    }
  }

  async function handleSaveDraft() {
    const p = buildPayload(); if (!p) return
    await createMutation.mutateAsync(p); navigate('/erp/quotes')
  }

  async function handleSendQuote() {
    const p = buildPayload(); if (!p) return
    const { data: q } = await createMutation.mutateAsync(p)
    await quotesApi.send(q.id); navigate('/erp/quotes')
  }

  if (!canWriteCommercial) return null

  const isSaving = createMutation.isPending
  const saveErr  = createMutation.error as any

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .cq-input, .cq-num {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .cq-num { width: auto; }
        .cq-input:focus, .cq-num:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .cq-line { background: #f8fafc; border: 1px solid #e9edf5; border-radius: 12px; padding: 14px; }
        .cq-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 16px; }
        @media(max-width:1024px) {
          .cq-layout { flex-direction: column !important; }
          .cq-summary { width: 100% !important; position: static !important; }
        }
        @media(max-width:640px) {
          .cq-client-grid { grid-template-columns: 1fr !important; }
          .cq-line-grid { grid-template-columns: 1fr auto auto !important; }
          .cq-line-net { display: none !important; }
          .cq-step-label { display: none; }
          .cq-line-actions { flex-wrap: wrap; }
        }
        @media(max-width:480px) {
          .cq-line-grid { grid-template-columns: 1fr 54px 86px !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button type="button" onClick={() => navigate('/erp/quotes')}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>Commercial</span>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
              <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/erp/quotes')}>Devis</span>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
              <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouveau</span>
            </div>
            <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,20px)', fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>Nouveau devis</h1>
          </div>
        </div>

        {/* Step indicators */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { n: 1, label: 'En-tête', done: !!selectedClient },
            { n: 2, label: 'Lignes', done: lines.some((l) => l.designation.trim()) },
            { n: 3, label: 'Envoi', done: false },
          ].map((step, i, arr) => (
            <div key={step.n} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '22px', height: '22px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, background: step.done ? 'var(--color-primary)' : '#f1f5f9', color: step.done ? '#fff' : '#94a3b8' }}>{step.n}</div>
                <span className="cq-step-label" style={{ fontSize: '12px', fontWeight: 600, color: step.done ? 'var(--color-primary)' : '#94a3b8' }}>{step.label}</span>
              </div>
              {i < arr.length - 1 && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>}
            </div>
          ))}
        </div>
      </div>

      {saveErr && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fee2e2', color: '#b91c1c', fontSize: '13px', marginBottom: '16px', border: '1px solid #fca5a5' }}>
          {saveErr?.response?.data?.error ?? 'Erreur lors de la sauvegarde.'}
        </div>
      )}

      {/* Two-column layout */}
      <div className="cq-layout" style={{ display: 'flex', gap: '20px', alignItems: 'flex-start' }}>

        {/* Left — Client + Lines */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Section 1 — Client & Validité */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>1. Client &amp; Validité</p>
            <div className="cq-client-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div style={{ position: 'relative' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Client *</label>
                {selectedClient ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--color-primary)', background: 'color-mix(in srgb, var(--color-primary) 6%, #fff)' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{selectedClient.nom}</span>
                    <button type="button" onClick={() => { setSelectedClient(null); setClientSearch('') }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '16px', lineHeight: 1, padding: '0 2px' }}>×</button>
                  </div>
                ) : (
                  <div style={{ position: 'relative' }}>
                    <input className="cq-input" value={clientSearch}
                      onChange={(e) => { setClientSearch(e.target.value); setShowDropdown(true) }}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                      placeholder="Rechercher un client…" />
                    {showDropdown && clientSuggestions.length > 0 && (
                      <ul style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: '4px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,.1)', maxHeight: '200px', overflowY: 'auto', listStyle: 'none', padding: '4px', margin: 0 }}>
                        {clientSuggestions.map((c) => (
                          <li key={c.id}>
                            <button type="button" onMouseDown={() => { setSelectedClient(c); setClientSearch(''); setShowDropdown(false) }}
                              style={{ width: '100%', textAlign: 'left', padding: '8px 12px', borderRadius: '7px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '13px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}
                              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = '#f8fafc' }}
                              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'none' }}>
                              <span style={{ fontWeight: 600 }}>{c.nom}</span>
                              {c.telephone && <span style={{ fontSize: '11px', color: '#94a3b8' }}>{c.telephone}</span>}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {showDropdown && clientSearch.length >= 2 && clientSuggestions.length === 0 && (
                      <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 20, marginTop: '4px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#94a3b8', textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,.08)' }}>
                        Aucun client trouvé
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Date de validité</label>
                <input type="date" className="cq-input" value={validityDate} onChange={(e) => setValidityDate(e.target.value)} />
              </div>
            </div>
          </div>

          {/* Section 2 — Lines */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
              <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>2. Lignes du devis</p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => setShowProductPicker(true)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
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
                const netHT = Math.round(line.qty * line.unitPrice * (1 - line.discountPct / 100))
                return (
                  <div key={line.id} className="cq-line">
                    <div className="cq-line-grid" style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto auto', gap: '8px', alignItems: 'end', marginBottom: '8px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Désignation</label>
                        <input className="cq-input" style={{ padding: '7px 10px', fontSize: '12px' }} value={line.designation}
                          onChange={(e) => updateLine(line.id, 'designation', e.target.value)} placeholder="Produit ou service" />
                      </div>
                      <div className="cq-line-qty">
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Qté</label>
                        <input type="number" min={1} className="cq-num"
                          style={{ width: '64px', padding: '7px 6px', fontSize: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none', textAlign: 'center' }}
                          value={line.qty} onChange={(e) => updateLine(line.id, 'qty', Number(e.target.value) || 1)} />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>PU HT</label>
                        <input type="number" min={0} className="cq-num"
                          style={{ width: '100px', padding: '7px 6px', fontSize: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', outline: 'none' }}
                          value={line.unitPrice} onChange={(e) => updateLine(line.id, 'unitPrice', Number(e.target.value) || 0)} />
                      </div>
                      <div className="cq-line-net" style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8', marginBottom: '4px' }}>Net HT</div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmtFCFA(netHT)}</div>
                      </div>
                      {lines.length > 1 && (
                        <button type="button" onClick={() => setLines((p) => p.filter((l) => l.id !== line.id))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: '18px', lineHeight: 1, padding: '4px', marginBottom: '0' }}>×</button>
                      )}
                    </div>
                    <div className="cq-line-actions" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                        Remise %
                        <input type="number" min={0} max={100}
                          style={{ width: '56px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', outline: 'none', textAlign: 'center' }}
                          value={line.discountPct} onChange={(e) => updateLine(line.id, 'discountPct', Number(e.target.value) || 0)} />
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                        TVA %
                        <input type="number" min={0} max={100}
                          style={{ width: '56px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '12px', outline: 'none', textAlign: 'center' }}
                          value={line.taxPct} onChange={(e) => updateLine(line.id, 'taxPct', Number(e.target.value) || 0)} />
                      </label>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Right — Summary & Actions */}
        <div className="cq-summary" style={{ width: '280px', flexShrink: 0, position: 'sticky', top: '20px' }}>
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>3. Récapitulatif</p>

            {!selectedClient && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fef9c3', border: '1px solid #fde68a', fontSize: '12px', color: '#d97706', marginBottom: '14px' }}>
                Sélectionnez un client pour enregistrer.
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>Sous-total HT</span>
                <span style={{ fontWeight: 600, color: '#1e293b' }}>{fmtFCFA(totals.subtotalHT)}</span>
              </div>
              {totals.totalDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: '#64748b' }}>Remise</span>
                  <span style={{ fontWeight: 600, color: '#16a34a' }}>−{fmtFCFA(totals.totalDiscount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#64748b' }}>TVA</span>
                <span style={{ fontWeight: 600, color: '#1e293b' }}>{fmtFCFA(totals.totalTax)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: '10px', borderTop: '1px solid #e9edf5', marginTop: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Total TTC</span>
                <span style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-primary)' }}>{fmtFCFA(totals.totalTTC)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button type="button" disabled={!selectedClient || isSaving} onClick={handleSendQuote}
                style={{ width: '100%', padding: '11px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: (!selectedClient || isSaving) ? 'not-allowed' : 'pointer', opacity: (!selectedClient || isSaving) ? 0.6 : 1 }}>
                {isSaving ? 'Envoi…' : 'Envoyer au client'}
              </button>
              <button type="button" disabled={!selectedClient || isSaving} onClick={handleSaveDraft}
                style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: (!selectedClient || isSaving) ? 'not-allowed' : 'pointer', opacity: (!selectedClient || isSaving) ? 0.6 : 1 }}>
                Enregistrer brouillon
              </button>
              <button type="button" onClick={() => navigate('/erp/quotes')}
                style={{ width: '100%', padding: '8px', background: 'none', border: 'none', fontSize: '12px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Product picker modal */}
      {showProductPicker && (
        <div className="cq-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) { setShowProductPicker(false); setProductSearch('') } }}>
          <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 20px 60px rgba(0,0,0,.2)', width: '100%', maxWidth: '480px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #e9edf5' }}>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Choisir depuis le catalogue</h3>
              <button onClick={() => { setShowProductPicker(false); setProductSearch('') }}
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
