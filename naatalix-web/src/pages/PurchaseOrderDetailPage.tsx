import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { purchaseOrdersApi } from '@/lib/api'
import type { PurchasePaymentPayload, PurchaseOrderLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const EMPTY_LINE: PurchaseOrderLine = { designation: '', quantite: 1, prixUnitaire: 0, tauxTaxe: 0 }

const STATUT: Record<string, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon',  bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',    bg: '#eff6ff', color: '#3b82f6' },
  confirmee: { label: 'Confirmée',  bg: '#fef9c3', color: '#d97706' },
  recue:     { label: 'Reçue',      bg: '#dcfce7', color: '#16a34a' },
  annulee:   { label: 'Annulée',    bg: '#fee2e2', color: '#ef4444' },
}

const MOYEN_LABELS: Record<string, string> = {
  especes:      'Espèces',
  virement:     'Virement bancaire',
  cheque:       'Chèque',
  mobile_money: 'Mobile Money',
  autre:        'Autre',
}

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function PurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()
  const qc = useQueryClient()
  const numId = Number(id)

  const [showPayModal,  setShowPayModal]  = useState(false)
  const [payForm, setPayForm]             = useState<PurchasePaymentPayload>({ montant: 0, moyen: 'virement', reference: '' })
  const [showLineModal, setShowLineModal] = useState(false)
  const [editingLine, setEditingLine]     = useState<(PurchaseOrderLine & { id: number }) | null>(null)
  const [lineForm, setLineForm]           = useState<PurchaseOrderLine>(EMPTY_LINE)

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['purchase-order', numId] })
    qc.invalidateQueries({ queryKey: ['purchase-order-payments', numId] })
  }

  const { data: po, isLoading } = useQuery({
    queryKey: ['purchase-order', numId],
    queryFn: () => purchaseOrdersApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })
  const { data: paymentsData } = useQuery({
    queryKey: ['purchase-order-payments', numId],
    queryFn: () => purchaseOrdersApi.listPayments(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const sendMutation    = useMutation({ mutationFn: () => purchaseOrdersApi.send(numId),    onSuccess: invalidate })
  const confirmMutation = useMutation({ mutationFn: () => purchaseOrdersApi.confirm(numId), onSuccess: invalidate })
  const receiveMutation = useMutation({ mutationFn: () => purchaseOrdersApi.receive(numId), onSuccess: invalidate })
  const cancelMutation  = useMutation({ mutationFn: () => purchaseOrdersApi.cancel(numId),  onSuccess: invalidate })

  const payMutation = useMutation({
    mutationFn: (data: PurchasePaymentPayload) => purchaseOrdersApi.recordPayment(numId, data),
    onSuccess: () => { invalidate(); setShowPayModal(false); setPayForm({ montant: 0, moyen: 'virement', reference: '' }) },
  })

  const addLineMutation    = useMutation({ mutationFn: (data: PurchaseOrderLine) => purchaseOrdersApi.addLine(numId, data), onSuccess: () => { invalidate(); closeLineModal() } })
  const updateLineMutation = useMutation({ mutationFn: ({ lineId, data }: { lineId: number; data: Partial<PurchaseOrderLine> }) => purchaseOrdersApi.updateLine(numId, lineId, data), onSuccess: () => { invalidate(); closeLineModal() } })
  const deleteLineMutation = useMutation({ mutationFn: (lineId: number) => purchaseOrdersApi.deleteLine(numId, lineId), onSuccess: invalidate })

  const openAddLine  = () => { setEditingLine(null); setLineForm(EMPTY_LINE); setShowLineModal(true) }
  const openEditLine = (l: any) => {
    setEditingLine(l)
    setLineForm({ designation: l.designation ?? l.product?.nom ?? '', quantite: l.quantite, prixUnitaire: l.prixUnitaireHt ?? l.coutUnitaire ?? l.prixUnitaire ?? 0, tauxTaxe: l.tauxTaxe ?? 0 })
    setShowLineModal(true)
  }
  const closeLineModal = () => { setShowLineModal(false); setEditingLine(null) }
  const submitLine = () => {
    if (!lineForm.designation.trim() || lineForm.quantite <= 0) return
    if (editingLine) updateLineMutation.mutate({ lineId: editingLine.id, data: lineForm })
    else addLineMutation.mutate(lineForm)
  }
  const handlePay = () => {
    if (payForm.montant <= 0) return
    payMutation.mutate({ montant: payForm.montant, moyen: payForm.moyen, reference: payForm.reference || undefined })
  }

  if (isLoading) return <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
  if (!po) return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
      <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Bon de commande introuvable</p>
      <button onClick={() => navigate('/purchase-orders')} style={{ fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>← Retour</button>
    </div>
  )

  const p           = po as any
  const badge       = STATUT[p.statut] ?? STATUT.brouillon
  const lignes      = p.lignes ?? []
  const paiements   = (paymentsData as any) ?? p.paiements ?? []
  const supplier    = p.supplier
  const solde       = p.soldeRestant ?? 0
  const pctPaye     = p.totalTTC > 0 ? Math.round(((p.montantPaye ?? 0) / p.totalTTC) * 100) : 0
  const canEdit     = canWriteStock && p.statut === 'brouillon'
  const canPay      = canWriteStock && ['confirmee', 'recue'].includes(p.statut) && solde > 0
  const isOverdue   = p.dateEcheance && solde > 0 && new Date(p.dateEcheance) < new Date()
  const lineBusy    = addLineMutation.isPending || updateLineMutation.isPending

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .pod-input, .pod-select {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .pod-input:focus, .pod-select:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .pod-line-row:hover { background: #f8fafc; }
        .pod-line-row { transition: background 0.12s; }
        .pod-action-btns { display:flex; gap:8px; flex-wrap:wrap; flex-shrink:0; }
        @media(max-width:540px) {
          .pod-action-btns { width:100%; order:3; }
          .pod-action-btns button { flex:1; min-width:0; justify-content:center; }
        }
      `}</style>

      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => navigate('/purchase-orders')}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/purchase-orders')}>Bons de commande</span>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
              <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>{p.numero}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>{p.numero}</h1>
              <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
              {isOverdue && <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#ef4444' }}>En retard</span>}
              {supplier && <span style={{ fontSize: '12px', color: '#64748b' }}>{supplier.nom}</span>}
            </div>
          </div>
          {canWriteStock && (
            <div className="pod-action-btns">
              {p.statut === 'brouillon' && (
                <button onClick={() => sendMutation.mutate()} disabled={sendMutation.isPending}
                  style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: '#eff6ff', color: '#3b82f6', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: sendMutation.isPending ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                  {sendMutation.isPending ? 'Envoi…' : 'Envoyer'}
                </button>
              )}
              {p.statut === 'envoyee' && (
                <button onClick={() => confirmMutation.mutate()} disabled={confirmMutation.isPending}
                  style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: '#fef9c3', color: '#d97706', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: confirmMutation.isPending ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {confirmMutation.isPending ? 'Confirmation…' : 'Confirmer réception'}
                </button>
              )}
              {p.statut === 'confirmee' && (
                <button onClick={() => receiveMutation.mutate()} disabled={receiveMutation.isPending}
                  style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: receiveMutation.isPending ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12H2l10-10 10 10h-3"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/><rect x="9" y="12" width="6" height="9"/></svg>
                  {receiveMutation.isPending ? 'Enregistrement…' : 'Marquer reçu'}
                </button>
              )}
              {canPay && (
                <button onClick={() => { setPayForm({ montant: solde, moyen: 'virement', reference: '' }); setShowPayModal(true) }}
                  style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                  Paiement
                </button>
              )}
              {['brouillon', 'envoyee'].includes(p.statut) && (
                <button onClick={() => { if (confirm('Annuler ce bon de commande ?')) cancelMutation.mutate() }} disabled={cancelMutation.isPending}
                  style={{ padding: '8px 16px', borderRadius: '10px', border: '1px solid #fee2e2', background: '#fff5f5', color: '#ef4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: cancelMutation.isPending ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                  Annuler
                </button>
              )}
              <button onClick={() => purchaseOrdersApi.getPdf(numId).then((r) => {
                const url = URL.createObjectURL(r.data as Blob)
                Object.assign(document.createElement('a'), { href: url, download: `${p.numero}.pdf` }).click()
              })} style={{ padding: '8px 16px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                PDF
              </button>
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Top cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '16px' }}>
          {/* Infos */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Informations</h2>
            <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {supplier && (
                <div style={{ gridColumn: '1/-1' }}>
                  <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Fournisseur</dt>
                  <dd style={{ margin: '3px 0 0', fontSize: '13px', fontWeight: 700, cursor: 'pointer', color: 'var(--color-primary)' } as any}
                    onClick={() => navigate(`/suppliers/${supplier.id}`)}>
                    {supplier.nom}
                  </dd>
                </div>
              )}
              <div>
                <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Date commande</dt>
                <dd style={{ margin: '3px 0 0', fontSize: '13px', color: '#475569' }}>{fmtDate(p.dateCommande)}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Date échéance</dt>
                <dd style={{ margin: '3px 0 0', fontSize: '13px', color: isOverdue ? '#ef4444' : '#475569', fontWeight: isOverdue ? 700 : 400 }}>{fmtDate(p.dateEcheance)}</dd>
              </div>
              {p.notes && (
                <div style={{ gridColumn: '1/-1' }}>
                  <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Notes</dt>
                  <dd style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b', whiteSpace: 'pre-line' }}>{p.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Totaux */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Totaux & Paiement</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#94a3b8' }}>Sous-total HT</span>
                <span style={{ color: '#1e293b' }}>{fmtFCFA(p.sousTotal)}</span>
              </div>
              {p.totalTaxes > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>TVA</span>
                  <span style={{ color: '#1e293b' }}>{fmtFCFA(p.totalTaxes)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, paddingTop: '10px', borderTop: '1px solid #e9edf5' }}>
                <span style={{ color: '#1e293b' }}>Total TTC</span>
                <span style={{ color: 'var(--color-primary)' }}>{fmtFCFA(p.totalTTC)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#94a3b8' }}>Payé</span>
                <span style={{ color: '#16a34a', fontWeight: 700 }}>{fmtFCFA(p.montantPaye ?? 0)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700 }}>
                <span style={{ color: '#94a3b8' }}>Solde dû</span>
                <span style={{ color: solde > 0 ? '#ef4444' : '#16a34a' }}>{fmtFCFA(solde)}</span>
              </div>
            </div>
            {p.totalTTC > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', marginBottom: '5px' }}>
                  <span>Avancement paiement</span><span>{pctPaye}%</span>
                </div>
                <div style={{ height: '7px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: '100px', width: `${pctPaye}%`, background: pctPaye >= 100 ? '#16a34a' : pctPaye >= 50 ? '#d97706' : '#ef4444', transition: 'width 0.5s' }} />
                </div>
              </div>
            )}
            {canPay && (
              <button onClick={() => { setPayForm({ montant: solde, moyen: 'virement', reference: '' }); setShowPayModal(true) }}
                style={{ marginTop: '14px', width: '100%', padding: '10px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                Enregistrer un paiement
              </button>
            )}
          </div>
        </div>

        {/* Lignes */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #e9edf5' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Articles commandés ({lignes.length})</h2>
            {canEdit && (
              <button onClick={openAddLine} style={{ fontSize: '12px', color: 'var(--color-primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>+ Ajouter</button>
            )}
          </div>
          {lignes.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Aucun article.{canEdit && ' Ajoutez-en un.'}</div>
          ) : (
            <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                  {['Produit', 'Qté', 'P.U. HT', 'Total HT', ...(canEdit ? [''] : [])].map((h, i) => (
                    <th key={i} style={{ padding: '10px 16px', textAlign: i >= 1 && i <= 3 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lignes.map((l: any, i: number) => (
                  <tr key={l.id ?? i} className="pod-line-row" style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '11px 16px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{l.designation ?? l.product?.nom ?? '—'}</div>
                      {l.product?.reference && <div style={{ fontSize: '11px', color: '#94a3b8' }}>{l.product.reference}</div>}
                    </td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '13px', color: '#475569' }}>{l.quantite}</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap' }}>{fmtFCFA(l.prixUnitaireHt ?? l.coutUnitaire ?? l.prixUnitaire ?? 0)}</td>
                    <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>
                      {fmtFCFA(l.totalLigneHT ?? l.sousTotal ?? (l.quantite * (l.prixUnitaireHt ?? l.coutUnitaire ?? l.prixUnitaire ?? 0)))}
                    </td>
                    {canEdit && (
                      <td style={{ padding: '11px 16px' }}>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                          <button onClick={() => openEditLine(l)} style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                            <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
                          </button>
                          <button onClick={() => { if (confirm('Supprimer cet article ?')) deleteLineMutation.mutate(l.id) }} disabled={deleteLineMutation.isPending}
                            style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #fee2e2', background: '#fff5f5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                            <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </div>

        {/* Paiements */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Paiements ({paiements.length})</h2>
            {canPay && (
              <button onClick={() => { setPayForm({ montant: solde, moyen: 'virement', reference: '' }); setShowPayModal(true) }}
                style={{ fontSize: '12px', color: 'var(--color-primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>
                + Ajouter
              </button>
            )}
          </div>
          {paiements.length === 0 ? (
            <p style={{ textAlign: 'center', fontSize: '13px', color: '#94a3b8', padding: '16px 0', margin: 0 }}>Aucun paiement enregistré</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
              {paiements.map((pay: any, i: number) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < paiements.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                  <div>
                    <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{fmtFCFA(pay.montant)}</p>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                      {MOYEN_LABELS[pay.moyen] ?? pay.moyen} · {fmtDate(pay.datePaiement ?? pay.createdAt)}
                    </p>
                  </div>
                  {pay.reference && <span style={{ fontFamily: 'monospace', fontSize: '11px', color: '#94a3b8', background: '#f1f5f9', padding: '3px 8px', borderRadius: '5px' }}>{pay.reference}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal ligne */}
      {showLineModal && (
        <div onClick={(e) => { if (e.target === e.currentTarget) closeLineModal() }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '20px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '460px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px 14px', borderBottom: '1px solid #e9edf5' }}>
              <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>{editingLine ? 'Modifier l\'article' : 'Ajouter un article'}</h2>
              <button onClick={closeLineModal} style={{ width: '30px', height: '30px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '15px' }}>×</button>
            </div>
            <div style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Désignation *</label>
                <input type="text" className="pod-input" value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  placeholder="Nom ou description de l'article" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Quantité *</label>
                  <input type="number" min={0.01} step={0.01} className="pod-input" value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Prix unitaire HT *</label>
                  <input type="number" min={0} step={1} className="pod-input" value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>TVA (%)</label>
                  <input type="number" min={0} max={100} step={0.5} className="pod-input" value={lineForm.tauxTaxe ?? 0}
                    onChange={(e) => setLineForm((f) => ({ ...f, tauxTaxe: Number(e.target.value) }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Remise (%)</label>
                  <input type="number" min={0} max={100} step={0.5} className="pod-input" value={(lineForm as any).remisePct ?? 0}
                    onChange={(e) => setLineForm((f) => ({ ...f, remisePct: Number(e.target.value) } as any))} />
                </div>
              </div>
              <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#94a3b8' }}>Total HT estimé</span>
                <strong style={{ color: '#1e293b' }}>{fmtFCFA(lineForm.quantite * lineForm.prixUnitaire * (1 - ((lineForm as any).remisePct ?? 0) / 100))}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', padding: '14px 24px', borderTop: '1px solid #e9edf5' }}>
              <button onClick={closeLineModal} style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Annuler</button>
              <button onClick={submitLine} disabled={lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0}
                style={{ padding: '9px 22px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: lineBusy ? 'not-allowed' : 'pointer', opacity: lineBusy ? 0.6 : 1 }}>
                {lineBusy ? 'Enregistrement…' : editingLine ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal paiement */}
      {showPayModal && (
        <div onClick={(e) => { if (e.target === e.currentTarget) setShowPayModal(false) }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '20px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '420px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px 14px', borderBottom: '1px solid #e9edf5' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>Enregistrer un paiement</h2>
                <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>Solde restant : {fmtFCFA(solde)}</p>
              </div>
              <button onClick={() => setShowPayModal(false)} style={{ width: '30px', height: '30px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '15px' }}>×</button>
            </div>
            <div style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Montant (FCFA) *</label>
                <input type="number" min={1} max={solde} className="pod-input" value={payForm.montant || ''}
                  onChange={(e) => setPayForm((f) => ({ ...f, montant: Number(e.target.value) }))} placeholder="0" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Moyen de paiement *</label>
                <select className="pod-select" value={payForm.moyen} onChange={(e) => setPayForm((f) => ({ ...f, moyen: e.target.value as PurchasePaymentPayload['moyen'] }))}>
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement bancaire</option>
                  <option value="cheque">Chèque</option>
                  <option value="mobile_money">Mobile Money (Wave / Orange)</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Référence / N° transaction</label>
                <input type="text" className="pod-input" value={payForm.reference ?? ''}
                  onChange={(e) => setPayForm((f) => ({ ...f, reference: e.target.value }))} placeholder="Optionnel" />
              </div>
              {payMutation.isError && <p style={{ margin: 0, fontSize: '12px', color: '#ef4444' }}>Une erreur est survenue. Réessayez.</p>}
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', padding: '14px 24px', borderTop: '1px solid #e9edf5' }}>
              <button onClick={() => setShowPayModal(false)} style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>Annuler</button>
              <button onClick={handlePay} disabled={payMutation.isPending || payForm.montant <= 0}
                style={{ padding: '9px 22px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: payMutation.isPending || payForm.montant <= 0 ? 'not-allowed' : 'pointer', opacity: payMutation.isPending || payForm.montant <= 0 ? 0.6 : 1 }}>
                {payMutation.isPending ? 'Enregistrement…' : 'Confirmer le paiement'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
