import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ordersApi } from '@/lib/api'
import type { QuoteLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const STATUT: Record<string, { label: string; bg: string; color: string }> = {
  brouillon:       { label: 'Brouillon',       bg: '#f1f5f9', color: '#64748b' },
  confirmee:       { label: 'Confirmée',        bg: '#eff6ff', color: '#3b82f6' },
  en_preparation:  { label: 'En préparation',   bg: '#fef9c3', color: '#d97706' },
  expediee:        { label: 'Expédiée',         bg: '#eff6ff', color: '#3b82f6' },
  livree:          { label: 'Livrée',           bg: '#dcfce7', color: '#16a34a' },
  annulee:         { label: 'Annulée',          bg: '#f1f5f9', color: '#94a3b8' },
}

const EMPTY_LINE: QuoteLine = { designation: '', quantite: 1, prixUnitaire: 0, tva: 0 }

function IconEdit() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
  )
}

export default function OrderDetailPage() {
  const { id }   = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const qc       = useQueryClient()
  const numId    = Number(id)

  const [showLineModal, setShowLineModal] = useState(false)
  const [editingLine, setEditingLine]     = useState<(QuoteLine & { id: number }) | null>(null)
  const [lineForm, setLineForm]           = useState<QuoteLine>(EMPTY_LINE)

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', numId],
    queryFn: () => ordersApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['order', numId] })
    qc.invalidateQueries({ queryKey: ['orders'] })
  }

  const confirmMutation  = useMutation({ mutationFn: () => ordersApi.confirm(numId),          onSuccess: invalidate })
  const prepareMutation  = useMutation({ mutationFn: () => ordersApi.startPreparation(numId), onSuccess: invalidate })
  const deliverMutation  = useMutation({ mutationFn: () => ordersApi.deliver(numId),          onSuccess: invalidate })
  const cancelMutation   = useMutation({ mutationFn: () => ordersApi.cancel(numId),           onSuccess: invalidate })
  const invoiceMutation  = useMutation({
    mutationFn: () => ordersApi.convertToInvoice(numId),
    onSuccess: () => navigate('/erp/invoices'),
  })

  const addLineMutation = useMutation({
    mutationFn: (data: QuoteLine) => ordersApi.addLine(numId, data),
    onSuccess: () => { invalidate(); closeModal() },
  })
  const updateLineMutation = useMutation({
    mutationFn: ({ lineId, data }: { lineId: number; data: Partial<QuoteLine> }) =>
      ordersApi.updateLine(numId, lineId, data),
    onSuccess: () => { invalidate(); closeModal() },
  })
  const deleteLineMutation = useMutation({
    mutationFn: (lineId: number) => ordersApi.deleteLine(numId, lineId),
    onSuccess: invalidate,
  })

  const openAdd  = () => { setEditingLine(null); setLineForm(EMPTY_LINE); setShowLineModal(true) }
  const openEdit = (l: any) => {
    setEditingLine(l)
    setLineForm({ designation: l.designation ?? l.product?.nom ?? '', quantite: l.quantite, prixUnitaire: l.prixUnitaire ?? l.prixUnitaireHt ?? 0, tva: l.tauxTaxe ?? 0 })
    setShowLineModal(true)
  }
  const closeModal = () => { setShowLineModal(false); setEditingLine(null) }
  const submitLine = () => {
    if (!lineForm.designation.trim() || lineForm.quantite <= 0) return
    if (editingLine) {
      updateLineMutation.mutate({ lineId: editingLine.id, data: lineForm })
    } else {
      addLineMutation.mutate(lineForm)
    }
  }

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '256px', fontSize: '13px', color: '#94a3b8' }}>
        Chargement…
      </div>
    )
  }

  if (!order) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '256px', gap: '8px' }}>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>Commande introuvable</p>
        <button onClick={() => navigate('/erp/orders')} style={{ background: 'none', border: 'none', fontSize: '12px', color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline' }}>
          ← Retour aux commandes
        </button>
      </div>
    )
  }

  const o          = order as any
  const statutMeta = STATUT[o.statut] ?? { label: o.statut, bg: '#f1f5f9', color: '#64748b' }
  const lignes     = o.lignes ?? []
  const paiements  = o.paiements ?? []
  const isBusy     = confirmMutation.isPending || prepareMutation.isPending || deliverMutation.isPending || cancelMutation.isPending || invoiceMutation.isPending
  const canEditLines = canWriteCommercial && o.statut === 'brouillon'
  const lineBusy   = addLineMutation.isPending || updateLineMutation.isPending

  const card = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .od-action-btns { display:flex; gap:8px; flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .od-action-btns::-webkit-scrollbar { display:none; }
        @media(max-width:540px) { .od-action-btns { width:100%; order:3; flex-wrap:wrap; } .od-action-btns button { flex:1; min-width:0; justify-content:center; } }
        .od-input { width:100%; padding:9px 12px; border-radius:8px; border:1px solid #e2e8f0; background:#fff; font-size:13px; color:#334155; outline:none; box-sizing:border-box; font-family:inherit; transition:border-color 0.15s; }
        .od-input:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px color-mix(in srgb,var(--color-primary) 12%,transparent); }
        .od-trow:hover { background:#f8fafc; }
        .od-trow { transition:background 0.1s; }
      `}</style>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/erp/orders')} style={{ background: 'none', border: 'none', fontSize: '11px', color: 'var(--color-primary)', cursor: 'pointer', flexShrink: 0 }}>
            ← Commandes
          </button>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
          <h1 style={{ margin: 0, fontFamily: 'monospace', fontSize: 'clamp(14px,4vw,18px)', fontWeight: 800, color: 'var(--color-primary)' }}>{o.numero ?? `#${numId}`}</h1>
          <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: statutMeta.bg, color: statutMeta.color, flexShrink: 0 }}>
            {statutMeta.label}
          </span>
        </div>

        {canWriteCommercial && (
          <div className="od-action-btns">
            {o.statut === 'brouillon' && (
              <button onClick={() => confirmMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {confirmMutation.isPending ? '…' : 'Confirmer'}
              </button>
            )}
            {o.statut === 'confirmee' && (
              <button onClick={() => prepareMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#fef9c3', color: '#d97706', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                {prepareMutation.isPending ? '…' : 'Mettre en préparation'}
              </button>
            )}
            {o.statut === 'en_preparation' && (
              <button onClick={() => deliverMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12H2l10-10 10 10h-3"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>
                {deliverMutation.isPending ? '…' : 'Marquer livré'}
              </button>
            )}
            {(o.statut === 'livree' || o.statut === 'confirmee') && (
              <button onClick={() => invoiceMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                {invoiceMutation.isPending ? '…' : 'Générer facture'}
              </button>
            )}
            {o.statut !== 'annulee' && o.statut !== 'livree' && (
              <button onClick={() => cancelMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #ef4444', background: '#fff', color: '#ef4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                {cancelMutation.isPending ? '…' : 'Annuler'}
              </button>
            )}
            <button
              onClick={() => ordersApi.getPdf(numId).then((r) => {
                const url = URL.createObjectURL(r.data as Blob)
                Object.assign(document.createElement('a'), { href: url, download: `${o.numero ?? numId}.pdf` }).click()
                URL.revokeObjectURL(url)
              })}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              PDF
            </button>
            <button
              onClick={() => ordersApi.getDeliveryNote(numId).then((r) => {
                const url = URL.createObjectURL(r.data as Blob)
                Object.assign(document.createElement('a'), { href: url, download: `BL-${o.numero ?? numId}.pdf` }).click()
                URL.revokeObjectURL(url)
              })}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
              Bon de livraison
            </button>
          </div>
        )}
      </div>

      {/* Main */}
      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '900px', width: '100%', margin: '0 auto' }}>

        {/* Info + Totaux */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '16px' }}>
          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Informations</h2>
            <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Client</dt>
                <dd style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{o.customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Référence</dt>
                <dd style={{ margin: 0, fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{o.numero ?? `#${numId}`}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Date commande</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{formatDate(o.dateCommande ?? o.createdAt)}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Livraison prévue</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{formatDate(o.dateLivraisonPrevue)}</dd>
              </div>
              {o.customer?.telephone && (
                <div>
                  <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Tél client</dt>
                  <dd style={{ margin: 0, fontSize: '13px' }}>
                    <a href={`tel:${o.customer.telephone}`} style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>{o.customer.telephone}</a>
                  </dd>
                </div>
              )}
              {o.notes && (
                <div style={{ gridColumn: 'span 2' }}>
                  <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Notes</dt>
                  <dd style={{ margin: 0, fontSize: '12px', color: '#64748b', whiteSpace: 'pre-line' }}>{o.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Totaux</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Sous-total HT</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(o.sousTotal ?? 0)}</span>
              </div>
              {(o.remiseGlobale ?? 0) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444' }}>
                  <span>Remise</span>
                  <span style={{ fontFamily: 'monospace' }}>- {formatFCFA(o.remiseGlobale)}</span>
                </div>
              )}
              {(o.totalTaxes ?? 0) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>TVA</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(o.totalTaxes)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #e9edf5', fontWeight: 800, fontSize: '15px', color: 'var(--color-primary)' }}>
                <span>Total TTC</span>
                <span style={{ fontFamily: 'monospace' }}>{formatFCFA(o.totalTTC ?? 0)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Lignes */}
        <div style={{ ...card, overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #e9edf5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Produits commandés ({lignes.length})</h2>
            {canEditLines && (
              <button onClick={openAdd} style={{ background: 'none', border: 'none', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}>
                + Ajouter une ligne
              </button>
            )}
          </div>
          <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
            {lignes.length === 0 ? (
              <div style={{ padding: '32px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>
                Aucune ligne.{canEditLines && ' Ajoutez-en une.'}
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '520px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                    {['Produit / Désignation', 'Qté', 'P.U. HT', 'TVA', 'Total HT', ...(canEditLines ? [''] : [])].map((h, i) => (
                      <th key={i} style={{ padding: '10px 16px', textAlign: i >= 1 && i <= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l: any, i: number) => (
                    <tr key={l.id ?? i} className="od-trow">
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{l.designation || l.product?.nom || '—'}</div>
                        {l.product?.reference && (
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{l.product.reference}</div>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap' }}>{l.quantite}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '12px', color: '#334155', whiteSpace: 'nowrap' }}>{formatFCFA(l.prixUnitaire ?? l.prixUnitaireHt ?? 0)}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{l.tauxTaxe ?? 0}%</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>
                        {formatFCFA(l.totalLigneHT ?? (l.quantite * (l.prixUnitaire ?? l.prixUnitaireHt ?? 0)))}
                      </td>
                      {canEditLines && (
                        <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                            <button onClick={() => openEdit(l)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px', display: 'flex' }} title="Modifier"><IconEdit /></button>
                            <button onClick={() => deleteLineMutation.mutate(l.id)} disabled={deleteLineMutation.isPending} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px', display: 'flex', opacity: deleteLineMutation.isPending ? 0.4 : 1 }} title="Supprimer"><IconTrash /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Paiements (si présents) */}
        {paiements.length > 0 && (
          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Paiements ({paiements.length})</h2>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {paiements.map((p: any, i: number) => (
                <li key={i} style={{ padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', fontFamily: 'monospace' }}>{formatFCFA(p.montant)}</span>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>{p.modePaiement ?? 'Virement'} · {formatDate(p.datePaiement ?? p.createdAt)}</span>
                  </div>
                  {p.reference && <span style={{ fontSize: '11px', color: '#94a3b8' }}>{p.reference}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Suivi */}
        <div style={{ ...card, padding: '20px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Suivi</h2>
          <ol style={{ margin: 0, padding: '0 0 0 16px', listStyle: 'none', borderLeft: '2px solid #e9edf5', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: '#94a3b8' }}>
            <li>
              <strong style={{ color: '#334155' }}>Commande créée</strong>
              {' · '}{formatDate(o.dateCommande ?? o.createdAt)}
            </li>
            {o.statut !== 'brouillon' && (
              <li>
                <strong style={{ color: '#334155' }}>{statutMeta.label}</strong>
              </li>
            )}
            {o.dateLivraisonPrevue && (
              <li>Livraison prévue : {formatDate(o.dateLivraisonPrevue)}</li>
            )}
          </ol>
        </div>
      </div>

      {/* Modal ligne */}
      {showLineModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.2)', width: '100%', maxWidth: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>
              {editingLine ? 'Modifier la ligne' : 'Ajouter une ligne'}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Désignation *</label>
                <input className="od-input" type="text" value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  placeholder="Produit ou service" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Quantité *</label>
                  <input className="od-input" type="number" min={0.01} step={0.01} value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Prix unitaire HT *</label>
                  <input className="od-input" type="number" min={0} step={1} value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))} />
                </div>
              </div>
              <div style={{ maxWidth: '50%' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>TVA (%)</label>
                <input className="od-input" type="number" min={0} max={100} step={0.5} value={lineForm.tva ?? 0}
                  onChange={(e) => setLineForm((f) => ({ ...f, tva: Number(e.target.value) }))} />
              </div>
              <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#94a3b8' }}>Total HT estimé</span>
                <span style={{ fontWeight: 700, fontFamily: 'monospace', color: '#1e293b' }}>{formatFCFA(lineForm.quantite * lineForm.prixUnitaire)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={closeModal}
                style={{ padding: '9px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={submitLine} disabled={lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0}
                style={{ padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', opacity: (lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0) ? 0.6 : 1 }}>
                {lineBusy ? 'Enregistrement…' : editingLine ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
