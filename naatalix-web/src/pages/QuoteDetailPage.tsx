import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { quotesApi } from '@/lib/api'
import type { Quote, QuoteLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = Quote['statut']

const STATUS_CONFIG: Record<Statut, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon', bg: '#f1f5f9', color: '#64748b' },
  envoye:    { label: 'Envoyé',    bg: '#eff6ff', color: '#3b82f6' },
  accepte:   { label: 'Accepté',   bg: '#dcfce7', color: '#16a34a' },
  refuse:    { label: 'Refusé',    bg: '#fee2e2', color: '#ef4444' },
  expire:    { label: 'Expiré',    bg: '#fef9c3', color: '#d97706' },
}

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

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

export default function QuoteDetailPage() {
  const { id }     = useParams<{ id: string }>()
  const navigate   = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const qc         = useQueryClient()
  const numId      = Number(id)

  const [showLineModal, setShowLineModal] = useState(false)
  const [editingLine, setEditingLine]     = useState<(QuoteLine & { id: number }) | null>(null)
  const [lineForm, setLineForm]           = useState<QuoteLine>(EMPTY_LINE)

  const { data: quote, isLoading } = useQuery({
    queryKey: ['quote', numId],
    queryFn: () => quotesApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['quote', numId] })
    qc.invalidateQueries({ queryKey: ['quotes'] })
  }

  const sendMutation    = useMutation({ mutationFn: () => quotesApi.send(numId),    onSuccess: invalidate })
  const acceptMutation  = useMutation({ mutationFn: () => quotesApi.accept(numId),  onSuccess: invalidate })
  const refuseMutation  = useMutation({ mutationFn: () => quotesApi.refuse(numId),  onSuccess: invalidate })
  const expireMutation  = useMutation({ mutationFn: () => quotesApi.expire(numId),  onSuccess: invalidate })
  const convertMutation = useMutation({
    mutationFn: () => quotesApi.convertToOrder(numId),
    onSuccess: () => navigate('/erp/orders'),
  })

  const addLineMutation = useMutation({
    mutationFn: (data: QuoteLine) => quotesApi.addLine(numId, data),
    onSuccess: () => { invalidate(); closeModal() },
  })
  const updateLineMutation = useMutation({
    mutationFn: ({ lineId, data }: { lineId: number; data: Partial<QuoteLine> }) =>
      quotesApi.updateLine(numId, lineId, data),
    onSuccess: () => { invalidate(); closeModal() },
  })
  const deleteLineMutation = useMutation({
    mutationFn: (lineId: number) => quotesApi.deleteLine(numId, lineId),
    onSuccess: invalidate,
  })

  const openAdd = () => { setEditingLine(null); setLineForm(EMPTY_LINE); setShowLineModal(true) }
  const openEdit = (l: any) => {
    setEditingLine(l)
    setLineForm({ designation: l.designation, quantite: l.quantite, prixUnitaire: l.prixUnitaire, tva: l.tauxTaxe ?? 0 })
    setShowLineModal(true)
  }
  const closeModal = () => { setShowLineModal(false); setEditingLine(null) }

  const submitLine = () => {
    if (!lineForm.designation.trim() || lineForm.quantite <= 0 || lineForm.prixUnitaire < 0) return
    if (editingLine) {
      updateLineMutation.mutate({ lineId: editingLine.id, data: lineForm })
    } else {
      addLineMutation.mutate(lineForm)
    }
  }

  const downloadPDF = () =>
    quotesApi.getPdf(numId).then((r) => {
      const url = URL.createObjectURL(r.data as Blob)
      Object.assign(document.createElement('a'), { href: url, download: `${quote?.numero ?? 'devis'}.pdf` }).click()
      URL.revokeObjectURL(url)
    })

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '256px', fontSize: '13px', color: '#94a3b8' }}>
        Chargement…
      </div>
    )
  }

  if (!quote) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '256px', gap: '8px' }}>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>Devis introuvable</p>
        <button onClick={() => navigate('/erp/quotes')} style={{ background: 'none', border: 'none', fontSize: '12px', color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline' }}>
          ← Retour aux devis
        </button>
      </div>
    )
  }

  const statusMeta  = STATUS_CONFIG[quote.statut] ?? STATUS_CONFIG.brouillon
  const isBusy      = sendMutation.isPending || acceptMutation.isPending || refuseMutation.isPending || expireMutation.isPending || convertMutation.isPending
  const lineBusy    = addLineMutation.isPending || updateLineMutation.isPending
  const lignes      = (quote as any).lignes ?? []
  const canEditLines = canWriteCommercial && quote.statut === 'brouillon'

  const card = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .qd-action-btns { display:flex; gap:8px; flex-shrink:0; overflow-x:auto; scrollbar-width:none; }
        .qd-action-btns::-webkit-scrollbar { display:none; }
        @media(max-width:540px) { .qd-action-btns { width:100%; order:3; flex-wrap:wrap; } .qd-action-btns button { flex:1; min-width:0; justify-content:center; } }
        .qd-input { width:100%; padding:9px 12px; border-radius:8px; border:1px solid #e2e8f0; background:#fff; font-size:13px; color:#334155; outline:none; box-sizing:border-box; font-family:inherit; transition:border-color 0.15s; }
        .qd-input:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px color-mix(in srgb,var(--color-primary) 12%,transparent); }
        .qd-trow:hover { background:#f8fafc; }
        .qd-trow { transition:background 0.1s; }
      `}</style>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={() => navigate('/erp/quotes')} style={{ background: 'none', border: 'none', fontSize: '11px', color: 'var(--color-primary)', cursor: 'pointer', flexShrink: 0 }}>
            ← Devis
          </button>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
          <h1 style={{ margin: 0, fontFamily: 'monospace', fontSize: 'clamp(14px,4vw,18px)', fontWeight: 800, color: 'var(--color-primary)' }}>{quote.numero}</h1>
          <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: statusMeta.bg, color: statusMeta.color, flexShrink: 0 }}>
            {statusMeta.label}
          </span>
        </div>

        {canWriteCommercial && (
          <div className="qd-action-btns">
            {quote.statut === 'brouillon' && (
              <button onClick={() => sendMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                {sendMutation.isPending ? 'Envoi…' : 'Envoyer'}
              </button>
            )}
            {quote.statut === 'envoye' && (
              <>
                <button onClick={() => acceptMutation.mutate()} disabled={isBusy}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  {acceptMutation.isPending ? '…' : 'Accepté'}
                </button>
                <button onClick={() => refuseMutation.mutate()} disabled={isBusy}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #ef4444', background: '#fff', color: '#ef4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  {refuseMutation.isPending ? '…' : 'Refusé'}
                </button>
              </>
            )}
            {quote.statut === 'accepte' && (
              <button onClick={() => convertMutation.mutate()} disabled={isBusy}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                {convertMutation.isPending ? '…' : 'Convertir en commande'}
              </button>
            )}
            {(quote.statut === 'brouillon' || quote.statut === 'envoye') && (
              <button onClick={() => expireMutation.mutate()} disabled={isBusy}
                style={{ padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: isBusy ? 0.6 : 1, whiteSpace: 'nowrap', flexShrink: 0 }}>
                {expireMutation.isPending ? '…' : 'Marquer expiré'}
              </button>
            )}
            <button onClick={downloadPDF}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontSize: '12px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              PDF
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
                <dd style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{(quote as any).customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Référence</dt>
                <dd style={{ margin: 0, fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{quote.numero}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Créé le</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{formatDate(quote.createdAt)}</dd>
              </div>
              <div>
                <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Validité</dt>
                <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{formatDate((quote as any).dateValidite)}</dd>
              </div>
              {quote.notes && (
                <div style={{ gridColumn: 'span 2' }}>
                  <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Notes</dt>
                  <dd style={{ margin: 0, fontSize: '12px', color: '#64748b', whiteSpace: 'pre-line' }}>{quote.notes}</dd>
                </div>
              )}
            </dl>
          </div>

          <div style={{ ...card, padding: '20px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Totaux</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#94a3b8' }}>Sous-total HT</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(quote.sousTotal)}</span>
              </div>
              {quote.remiseGlobale > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#ef4444' }}>
                  <span>Remise</span>
                  <span style={{ fontFamily: 'monospace' }}>- {formatFCFA(quote.remiseGlobale)}</span>
                </div>
              )}
              {quote.totalTaxes > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#94a3b8' }}>TVA</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{formatFCFA(quote.totalTaxes)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #e9edf5', fontWeight: 800, fontSize: '15px', color: 'var(--color-primary)' }}>
                <span>Total TTC</span>
                <span style={{ fontFamily: 'monospace' }}>{formatFCFA(quote.totalTTC)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Lignes */}
        <div style={{ ...card, overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #e9edf5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Lignes ({lignes.length})</h2>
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
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                    {['Désignation', 'Qté', 'P.U. HT', 'TVA', 'Total HT', ...(canEditLines ? [''] : [])].map((h, i) => (
                      <th key={i} style={{ padding: '10px 16px', textAlign: i >= 1 && i <= 4 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l: any, i: number) => (
                    <tr key={l.id ?? i} className="qd-trow">
                      <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{l.designation}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '13px', color: '#334155', whiteSpace: 'nowrap' }}>{l.quantite}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '12px', color: '#334155', whiteSpace: 'nowrap' }}>{formatFCFA(l.prixUnitaire)}</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{l.tauxTaxe ?? 0}%</td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{formatFCFA(l.totalLigneHT ?? (l.quantite * l.prixUnitaire))}</td>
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

        {/* Historique */}
        <div style={{ ...card, padding: '20px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Historique</h2>
          <ol style={{ margin: 0, padding: '0 0 0 16px', listStyle: 'none', borderLeft: '2px solid #e9edf5', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', color: '#94a3b8' }}>
            <li>
              <strong style={{ color: '#334155' }}>Devis créé</strong>
              {' · '}{formatDate(quote.createdAt)}
            </li>
            {quote.statut !== 'brouillon' && (
              <li>
                <strong style={{ color: '#334155', textTransform: 'capitalize' }}>{statusMeta.label}</strong>
              </li>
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
                <input className="qd-input" type="text" value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  placeholder="Description du produit ou service" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Quantité *</label>
                  <input className="qd-input" type="number" min={0.01} step={0.01} value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Prix unitaire HT *</label>
                  <input className="qd-input" type="number" min={0} step={1} value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))} />
                </div>
              </div>
              <div style={{ maxWidth: '50%' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>TVA (%)</label>
                <input className="qd-input" type="number" min={0} max={100} step={0.5} value={lineForm.tva ?? 0}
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
