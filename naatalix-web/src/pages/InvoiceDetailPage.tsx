import { useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { invoicesApi } from '@/lib/api'
import type { PaymentPayload, QuoteLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import { useAuthStore } from '@/store/authStore'

const EMPTY_LINE: QuoteLine = { designation: '', quantite: 1, prixUnitaire: 0, tva: 0 }

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const STATUT_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon', bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',   bg: '#eff6ff', color: '#3b82f6' },
  annulee:   { label: 'Annulée',   bg: '#f1f5f9', color: '#94a3b8' },
}

const PAYMENT_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  payee:              { label: 'Payée',              bg: '#dcfce7', color: '#16a34a' },
  partiellement_payee:{ label: 'Partiellement payée', bg: '#fef9c3', color: '#d97706' },
  impayee:            { label: 'Impayée',            bg: '#fee2e2', color: '#ef4444' },
}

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

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { canWriteCommercial, isPro } = usePermissions()
  const company = useAuthStore((s) => s.company)
  const qc = useQueryClient()
  const numId = Number(id)
  const paytrackEnabled = !!company?.paytrackActif
  const [showPayModal, setShowPayModal] = useState(searchParams.get('pay') === '1')
  const [payForm, setPayForm] = useState<PaymentPayload>({ montant: 0, moyen: 'especes', reference: '' })
  const [showLineModal, setShowLineModal] = useState(false)
  const [editingLine, setEditingLine]     = useState<(QuoteLine & { id: number }) | null>(null)
  const [lineForm, setLineForm]           = useState<QuoteLine>(EMPTY_LINE)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['invoice', numId] })

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', numId],
    queryFn: () => invoicesApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const sendMutation = useMutation({ mutationFn: () => invoicesApi.send(numId), onSuccess: invalidate })
  const cancelMutation = useMutation({ mutationFn: () => invoicesApi.cancel(numId), onSuccess: invalidate })
  const creditNoteMutation = useMutation({
    mutationFn: () => invoicesApi.createCreditNote(numId),
    onSuccess: () => { invalidate(); navigate('/erp/invoices') },
  })
  const payMutation = useMutation({
    mutationFn: (data: PaymentPayload) => invoicesApi.recordPayment(numId, data),
    onSuccess: () => { invalidate(); setShowPayModal(false) },
  })

  const paytrackMutation = useMutation({
    mutationFn: () => invoicesApi.initiatePaytrack(numId),
    onSuccess: (res) => {
      const url = (res.data as any)?.paymentUrl
      if (url) window.open(url, '_blank', 'noopener,noreferrer')
      qc.invalidateQueries({ queryKey: ['paytrack-txs', numId] })
    },
  })

  const { data: paytrackTxs } = useQuery({
    queryKey: ['paytrack-txs', numId],
    queryFn: () => invoicesApi.listPaytrackTransactions(numId).then((r) => r.data),
    enabled: paytrackEnabled && !!numId,
  })

  const addLineMutation = useMutation({
    mutationFn: (data: QuoteLine) => invoicesApi.addLine(numId, data),
    onSuccess: () => { invalidate(); closeLineModal() },
  })
  const updateLineMutation = useMutation({
    mutationFn: ({ lineId, data }: { lineId: number; data: Partial<QuoteLine> }) =>
      invoicesApi.updateLine(numId, lineId, data),
    onSuccess: () => { invalidate(); closeLineModal() },
  })
  const deleteLineMutation = useMutation({
    mutationFn: (lineId: number) => invoicesApi.deleteLine(numId, lineId),
    onSuccess: invalidate,
  })

  const openAddLine = () => { setEditingLine(null); setLineForm(EMPTY_LINE); setShowLineModal(true) }
  const openEditLine = (l: any) => {
    setEditingLine(l)
    setLineForm({ designation: l.designation ?? l.description ?? '', quantite: l.quantite, prixUnitaire: l.prixUnitaireHt ?? l.prixUnitaire ?? 0, tva: l.tauxTaxe ?? 0 })
    setShowLineModal(true)
  }
  const closeLineModal = () => { setShowLineModal(false); setEditingLine(null) }

  const submitLine = () => {
    if (!lineForm.designation.trim() || lineForm.quantite <= 0) return
    if (editingLine) {
      updateLineMutation.mutate({ lineId: editingLine.id, data: lineForm })
    } else {
      addLineMutation.mutate(lineForm)
    }
  }

  const downloadReceipt = (paymentId: number) =>
    invoicesApi.getPaymentReceipt(numId, paymentId).then((r) => {
      const url = URL.createObjectURL(r.data as Blob)
      Object.assign(document.createElement('a'), { href: url, download: `recu-paiement-${paymentId}.pdf` }).click()
      URL.revokeObjectURL(url)
    })

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '256px', fontSize: '13px', color: '#94a3b8' }}>
        Chargement…
      </div>
    )
  }

  if (!invoice) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '256px', gap: '8px' }}>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>Facture introuvable</p>
        <button onClick={() => navigate('/erp/invoices')} style={{ background: 'none', border: 'none', fontSize: '12px', color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline' }}>
          ← Retour aux factures
        </button>
      </div>
    )
  }

  const statutMeta  = STATUT_BADGE[invoice.statut]  ?? { label: invoice.statut,  bg: '#f1f5f9', color: '#64748b' }
  const paymentMeta = PAYMENT_BADGE[(invoice as any).paymentStatus] ?? null
  const isOverdue   = invoice.dateEcheance && (invoice as any).soldeRestant > 0 && new Date(invoice.dateEcheance) < new Date()
  const lignes      = (invoice as any).lignes ?? []
  const paiements   = (invoice as any).paiements ?? []
  const canEditLines = canWriteCommercial && invoice.statut === 'brouillon'
  const lineBusy    = addLineMutation.isPending || updateLineMutation.isPending

  const card = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .id-action-btns { display:flex; gap:8px; flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .id-action-btns::-webkit-scrollbar { display:none; }
        @media(max-width:540px) { .id-action-btns { width:100%; order:3; flex-wrap:wrap; } .id-action-btns button { flex:1; min-width:0; justify-content:center; } }
        .id-input, .id-select { width:100%; padding:9px 12px; border-radius:8px; border:1px solid #e2e8f0; background:#fff; font-size:13px; color:#334155; outline:none; box-sizing:border-box; font-family:inherit; transition:border-color 0.15s; }
        .id-input:focus, .id-select:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px color-mix(in srgb,var(--color-primary) 12%,transparent); }
        .id-trow:hover { background:#f8fafc; }
        .id-trow { transition:background 0.1s; }
      `}</style>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/erp/invoices')} style={{ background: 'none', border: 'none', fontSize: '11px', color: 'var(--color-primary)', cursor: 'pointer', flexShrink: 0 }}>
            ← Factures
          </button>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
          <h1 style={{ margin: 0, fontFamily: 'monospace', fontSize: 'clamp(14px,4vw,18px)', fontWeight: 800, color: '#1e293b' }}>{invoice.numero}</h1>
          <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: statutMeta.bg, color: statutMeta.color, flexShrink: 0 }}>
            {statutMeta.label}
          </span>
          {paymentMeta && (
            <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: paymentMeta.bg, color: paymentMeta.color, flexShrink: 0 }}>
              {paymentMeta.label}
            </span>
          )}
          {isOverdue && (
            <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#ef4444', flexShrink: 0 }}>En retard</span>
          )}
        </div>
        <div className="id-action-btns">
          {invoice.statut === 'brouillon' && canWriteCommercial && (
            <button onClick={() => sendMutation.mutate()} disabled={sendMutation.isPending}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: sendMutation.isPending ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              {sendMutation.isPending ? 'Envoi…' : 'Envoyer'}
            </button>
          )}
          {invoice.statut === 'envoyee' && (invoice as any).paymentStatus !== 'payee' && canWriteCommercial && (
            <button onClick={() => setShowPayModal(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
              Enregistrer paiement
            </button>
          )}
          {(invoice.statut === 'brouillon' || invoice.statut === 'envoyee') && canWriteCommercial && (
            <button onClick={() => { if (confirm('Annuler cette facture ?')) cancelMutation.mutate() }} disabled={cancelMutation.isPending}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #ef4444', background: '#fff', color: '#ef4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: cancelMutation.isPending ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
              {cancelMutation.isPending ? '…' : 'Annuler'}
            </button>
          )}
          {isPro && canWriteCommercial && invoice.statut === 'envoyee' && (
            <button onClick={() => { if (confirm('Créer un avoir pour cette facture ? Une nouvelle facture d\'avoir sera générée.')) creditNoteMutation.mutate() }}
              disabled={creditNoteMutation.isPending}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, opacity: creditNoteMutation.isPending ? 0.6 : 1 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.5"/></svg>
              {creditNoteMutation.isPending ? '…' : 'Créer un avoir'}
            </button>
          )}
          {paytrackEnabled && canWriteCommercial && invoice.statut === 'envoyee' && (invoice as any).paymentStatus !== 'payee' && (
            <button onClick={() => { if (confirm('Initier un paiement en ligne via PayTrack ?')) paytrackMutation.mutate() }}
              disabled={paytrackMutation.isPending}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, opacity: paytrackMutation.isPending ? 0.6 : 1 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                <polyline points="17 14 19 14 21 14"/>
              </svg>
              {paytrackMutation.isPending ? 'Création…' : 'Payer en ligne'}
            </button>
          )}
          <button
            onClick={() => invoicesApi.getPdf(numId).then((r) => {
              const url = URL.createObjectURL(r.data as Blob)
              Object.assign(document.createElement('a'), { href: url, download: `${invoice.numero}.pdf` }).click()
            })}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            PDF
          </button>
        </div>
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
                <dd style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{(invoice as any).customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Référence</dt>
                <dd style={{ margin: 0, fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{invoice.numero}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Date émission</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{formatDate(invoice.dateEmission)}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Date échéance</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: isOverdue ? '#ef4444' : '#334155', fontWeight: isOverdue ? 700 : 400 }}>{formatDate(invoice.dateEcheance)}</dd>
              </div>
              {invoice.notes && (
                <div style={{ gridColumn: 'span 2' }}>
                  <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Notes</dt>
                  <dd style={{ margin: 0, fontSize: '12px', color: '#64748b', whiteSpace: 'pre-line' }}>{invoice.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Totaux</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Sous-total HT</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(invoice.sousTotal)}</span>
              </div>
              {invoice.remiseGlobale > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444' }}>
                  <span>Remise</span>
                  <span style={{ fontFamily: 'monospace' }}>- {formatFCFA(invoice.remiseGlobale)}</span>
                </div>
              )}
              {invoice.totalTaxes > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>TVA</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(invoice.totalTaxes)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #e9edf5', fontWeight: 800, fontSize: '15px', color: '#1e293b' }}>
                <span>Total TTC</span>
                <span style={{ fontFamily: 'monospace' }}>{formatFCFA(invoice.totalTTC)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a', fontWeight: 600 }}>
                <span>Encaissé</span>
                <span style={{ fontFamily: 'monospace' }}>{formatFCFA(invoice.montantPaye)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: (invoice as any).soldeRestant > 0 ? '#ef4444' : '#16a34a' }}>
                <span>Solde restant</span>
                <span style={{ fontFamily: 'monospace' }}>{formatFCFA((invoice as any).soldeRestant ?? 0)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Lignes */}
        <div style={{ ...card, overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #e9edf5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Lignes ({lignes.length})</h2>
            {canEditLines && (
              <button onClick={openAddLine} style={{ background: 'none', border: 'none', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}>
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
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                    {['Description', 'Qté', 'P.U. HT', 'TVA', 'Total HT', ...(canEditLines ? [''] : [])].map((h, i) => (
                      <th key={i} style={{ padding: '10px 16px', textAlign: i >= 1 && i <= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l: any, i: number) => (
                    <tr key={l.id ?? i} className="id-trow">
                      <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{l.designation ?? l.description ?? l.product?.nom ?? '—'}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap' }}>{l.quantite}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '12px', color: '#334155', whiteSpace: 'nowrap' }}>{formatFCFA(l.prixUnitaireHt ?? l.prixUnitaire ?? 0)}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{l.tauxTaxe ?? 0}%</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{formatFCFA(l.totalLigneHT ?? l.sousTotal ?? (l.quantite * (l.prixUnitaireHt ?? l.prixUnitaire ?? 0)))}</td>
                      {canEditLines && (
                        <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                            <button onClick={() => openEditLine(l)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '2px', display: 'flex' }} title="Modifier"><IconEdit /></button>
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

        {/* Paiements PayTrack */}
        {paytrackEnabled && Array.isArray(paytrackTxs) && paytrackTxs.length > 0 && (
          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Transactions PayTrack</h2>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(paytrackTxs as any[]).map((tx: any, i: number) => {
                const statutBadge: Record<string, { bg: string; color: string; label: string }> = {
                  en_attente: { bg: '#fef9c3', color: '#b45309', label: 'En attente' },
                  reussi:     { bg: '#dcfce7', color: '#16a34a', label: 'Réussi' },
                  echoue:     { bg: '#fee2e2', color: '#dc2626', label: 'Échoué' },
                }
                const badge = statutBadge[tx.statut] ?? { bg: '#f1f5f9', color: '#64748b', label: tx.statut }
                return (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '10px', background: '#f8fafc', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', fontFamily: 'monospace' }}>{formatFCFA(tx.montant)}</span>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>{formatDate(tx.createdAt)} · réf. {tx.referenceInterne}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      {tx.paymentUrl && tx.statut === 'en_attente' && (
                        <a href={tx.paymentUrl} target="_blank" rel="noopener noreferrer"
                          style={{ fontSize: '12px', color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 700 }}>
                          Ouvrir le lien
                        </a>
                      )}
                      <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {/* Paiements */}
        <div style={{ ...card, padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Paiements reçus</h2>
            {invoice.statut === 'envoyee' && (invoice as any).paymentStatus !== 'payee' && canWriteCommercial && (
              <button onClick={() => setShowPayModal(true)} style={{ background: 'none', border: 'none', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}>
                + Enregistrer paiement
              </button>
            )}
          </div>
          {paiements.length === 0 ? (
            <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Aucun paiement enregistré.</p>
          ) : (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {paiements.map((p: any, i: number) => (
                <li key={i} style={{ padding: '10px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', fontFamily: 'monospace' }}>{formatFCFA(p.montant)}</span>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>{p.moyen ?? 'especes'} · {formatDate(p.datePaiement ?? p.createdAt)}</span>
                    {p.reference && <span style={{ fontSize: '11px', color: '#94a3b8' }}>{p.reference}</span>}
                  </div>
                  {p.id && (
                    <button onClick={() => downloadReceipt(p.id)} style={{ background: 'none', border: 'none', fontSize: '12px', color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline', flexShrink: 0 }}>
                      Reçu PDF
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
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
                <input className="id-input" type="text" value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  placeholder="Description du produit ou service" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Quantité *</label>
                  <input className="id-input" type="number" min={0.01} step={0.01} value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Prix unitaire HT *</label>
                  <input className="id-input" type="number" min={0} step={1} value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))} />
                </div>
              </div>
              <div style={{ maxWidth: '50%' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>TVA (%)</label>
                <input className="id-input" type="number" min={0} max={100} step={0.5} value={lineForm.tva ?? 0}
                  onChange={(e) => setLineForm((f) => ({ ...f, tva: Number(e.target.value) }))} />
              </div>
              <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: '#94a3b8' }}>Total HT estimé</span>
                <span style={{ fontWeight: 700, fontFamily: 'monospace', color: '#1e293b' }}>{`${Math.round(lineForm.quantite * lineForm.prixUnitaire).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={closeLineModal}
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

      {/* Modal paiement */}
      {showPayModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.2)', width: '100%', maxWidth: '400px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>Enregistrer un paiement</h2>
              <button onClick={() => setShowPayModal(false)} style={{ background: 'none', border: 'none', fontSize: '20px', lineHeight: 1, color: '#94a3b8', cursor: 'pointer' }}>&times;</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Montant reçu (FCFA)</label>
                <input className="id-input" type="number" min={1} value={payForm.montant || ''}
                  onChange={(e) => setPayForm((f) => ({ ...f, montant: Number(e.target.value) }))}
                  placeholder={`Max: ${formatFCFA((invoice as any).soldeRestant ?? invoice.totalTTC)}`} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Mode de paiement</label>
                <select className="id-select" value={payForm.moyen}
                  onChange={(e) => setPayForm((f) => ({ ...f, moyen: e.target.value as PaymentPayload['moyen'] }))}>
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement bancaire</option>
                  <option value="cheque">Chèque</option>
                  <option value="mobile_money">Mobile Money (Wave / Orange)</option>
                  <option value="autre">Autre</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Référence (optionnel)</label>
                <input className="id-input" type="text" value={payForm.reference}
                  onChange={(e) => setPayForm((f) => ({ ...f, reference: e.target.value }))}
                  placeholder="N° virement, reçu…" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowPayModal(false)}
                style={{ padding: '9px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={() => payMutation.mutate(payForm)} disabled={payMutation.isPending || !payForm.montant}
                style={{ padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', opacity: (payMutation.isPending || !payForm.montant) ? 0.6 : 1 }}>
                {payMutation.isPending ? 'Enregistrement…' : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
