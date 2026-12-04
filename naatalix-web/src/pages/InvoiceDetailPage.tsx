import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { invoicesApi } from '@/lib/api'
import type { PaymentPayload, QuoteLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const EMPTY_LINE: QuoteLine = { designation: '', quantite: 1, prixUnitaire: 0, tva: 0 }

function IconEdit() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
  )
}

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const STATUT_BADGE: Record<string, { label: string; cls: string }> = {
  brouillon: { label: 'Brouillon', cls: 'bg-surface-container text-on-surface-variant' },
  envoyee:   { label: 'Envoyée',   cls: 'bg-primary-container text-primary' },
  annulee:   { label: 'Annulée',   cls: 'bg-surface-container text-outline' },
}

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  payee:              { label: 'Payée',              cls: 'bg-success-container text-on-success-container' },
  partiellement_payee:{ label: 'Partiellement payée', cls: 'bg-warning-container text-on-warning-container' },
  impayee:            { label: 'Impayée',            cls: 'bg-danger-container text-on-danger-container' },
}

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
  const qc = useQueryClient()
  const numId = Number(id)
  const [showPayModal, setShowPayModal] = useState(false)
  const [payForm, setPayForm] = useState<PaymentPayload>({
    montant: 0,
    moyen: 'especes',
    reference: '',
  })
  const [showLineModal, setShowLineModal] = useState(false)
  const [editingLine, setEditingLine]     = useState<(QuoteLine & { id: number }) | null>(null)
  const [lineForm, setLineForm]           = useState<QuoteLine>(EMPTY_LINE)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['invoice', numId] })

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice', numId],
    queryFn: () => invoicesApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const sendMutation = useMutation({
    mutationFn: () => invoicesApi.send(numId),
    onSuccess: invalidate,
  })

  const cancelMutation = useMutation({
    mutationFn: () => invoicesApi.cancel(numId),
    onSuccess: invalidate,
  })

  const payMutation = useMutation({
    mutationFn: (data: PaymentPayload) => invoicesApi.recordPayment(numId, data),
    onSuccess: () => { invalidate(); setShowPayModal(false) },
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

  const openAddLine = () => {
    setEditingLine(null)
    setLineForm(EMPTY_LINE)
    setShowLineModal(true)
  }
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
    return <div className="flex-1 flex items-center justify-center h-64 text-sm text-on-surface-variant">Chargement…</div>
  }

  if (!invoice) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-sm font-semibold">Facture introuvable</p>
        <button onClick={() => navigate('/erp/invoices')} className="text-xs text-primary hover:underline">← Retour aux factures</button>
      </div>
    )
  }

  const statutMeta   = STATUT_BADGE[invoice.statut]  ?? { label: invoice.statut,  cls: 'bg-surface-container text-on-surface-variant' }
  const paymentMeta  = PAYMENT_BADGE[(invoice as any).paymentStatus] ?? { label: (invoice as any).paymentStatus ?? '—', cls: 'bg-surface-container text-on-surface-variant' }
  const isOverdue    = invoice.dateEcheance && (invoice as any).soldeRestant > 0 && new Date(invoice.dateEcheance) < new Date()
  const lignes       = (invoice as any).lignes ?? []
  const paiements    = (invoice as any).paiements ?? []
  const canEditLines = canWriteCommercial && invoice.statut === 'brouillon'
  const lineBusy     = addLineMutation.isPending || updateLineMutation.isPending

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => navigate('/erp/invoices')} className="text-xs text-primary hover:underline">← Factures</button>
          <span className="text-on-surface-variant text-xs">/</span>
          <h1 className="text-xl font-semibold">{invoice.numero}</h1>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statutMeta.cls}`}>{statutMeta.label}</span>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${paymentMeta.cls}`}>{paymentMeta.label}</span>
          {isOverdue && (
            <span className="px-2.5 py-0.5 rounded-full bg-danger-container text-on-danger-container text-[11px] font-semibold">En retard</span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {invoice.statut === 'brouillon' && canWriteCommercial && (
            <button
              onClick={() => sendMutation.mutate()}
              disabled={sendMutation.isPending}
              className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium disabled:opacity-50"
            >
              {sendMutation.isPending ? 'Envoi…' : 'Envoyer'}
            </button>
          )}
          {invoice.statut === 'envoyee' && (invoice as any).paymentStatus !== 'payee' && canWriteCommercial && (
            <button
              onClick={() => setShowPayModal(true)}
              className="px-3 py-1.5 rounded bg-success-container text-on-success-container text-xs font-medium hover:opacity-90"
            >
              Enregistrer paiement
            </button>
          )}
          {(invoice.statut === 'brouillon' || invoice.statut === 'envoyee') && canWriteCommercial && (
            <button
              onClick={() => { if (confirm('Annuler cette facture ?')) cancelMutation.mutate() }}
              disabled={cancelMutation.isPending}
              className="px-3 py-1.5 rounded border border-danger-text text-danger-text text-xs font-medium hover:bg-danger-container/20 disabled:opacity-50"
            >
              {cancelMutation.isPending ? '…' : 'Annuler'}
            </button>
          )}
          <button
            onClick={() => invoicesApi.getPdf(numId).then((r) => {
              const url = URL.createObjectURL(r.data as Blob)
              Object.assign(document.createElement('a'), { href: url, download: `${invoice.numero}.pdf` }).click()
            })}
            className="px-3 py-1.5 rounded border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
          >
            Télécharger PDF
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 flex flex-col gap-5 max-w-5xl w-full mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Infos générales */}
          <section className="card p-5 flex flex-col gap-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">Informations</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Client</dt>
                <dd className="mt-0.5 font-medium">{(invoice as any).customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Référence</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{invoice.numero}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Date émission</dt>
                <dd className="mt-0.5">{formatDate(invoice.dateEmission)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Date échéance</dt>
                <dd className={`mt-0.5 ${isOverdue ? 'text-danger-text font-semibold' : ''}`}>
                  {formatDate(invoice.dateEcheance)}
                </dd>
              </div>
              {invoice.notes && (
                <div className="col-span-2">
                  <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Notes</dt>
                  <dd className="mt-0.5 text-on-surface-variant text-xs whitespace-pre-line">{invoice.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Totaux */}
          <section className="card p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold">Totaux</h2>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Sous-total HT</span>
                <span className="tabular-nums">{formatFCFA(invoice.sousTotal)}</span>
              </div>
              {invoice.remiseGlobale > 0 && (
                <div className="flex justify-between text-danger-text">
                  <span>Remise</span>
                  <span className="tabular-nums">- {formatFCFA(invoice.remiseGlobale)}</span>
                </div>
              )}
              {invoice.totalTaxes > 0 && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">TVA</span>
                  <span className="tabular-nums">{formatFCFA(invoice.totalTaxes)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-2 border-t border-outline-variant">
                <span>Total TTC</span>
                <span className="tabular-nums">{formatFCFA(invoice.totalTTC)}</span>
              </div>
              <div className="flex justify-between text-success-text font-medium">
                <span>Encaissé</span>
                <span className="tabular-nums">{formatFCFA(invoice.montantPaye)}</span>
              </div>
              <div className={`flex justify-between font-semibold ${(invoice as any).soldeRestant > 0 ? 'text-danger-text' : 'text-success-text'}`}>
                <span>Solde restant</span>
                <span className="tabular-nums">{formatFCFA((invoice as any).soldeRestant ?? 0)}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Lignes de facture */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-outline-variant flex items-center justify-between">
            <h2 className="text-sm font-semibold">Lignes ({lignes.length})</h2>
            {canEditLines && (
              <button onClick={openAddLine} className="text-xs text-primary font-medium hover:underline">
                + Ajouter une ligne
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            {lignes.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-on-surface-variant">
                Aucune ligne.{canEditLines && ' Ajoutez-en une.'}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wide">
                    <th className="px-5 py-2.5 text-left">Description</th>
                    <th className="px-4 py-2.5 text-right">Qté</th>
                    <th className="px-4 py-2.5 text-right">P.U. HT</th>
                    <th className="px-4 py-2.5 text-right">TVA</th>
                    <th className="px-4 py-2.5 text-right">Total HT</th>
                    {canEditLines && <th className="px-4 py-2.5 w-20" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {lignes.map((l: any, i: number) => (
                    <tr key={l.id ?? i} className="hover:bg-surface-container-low/50">
                      <td className="px-5 py-3 font-medium">{l.designation ?? l.description ?? l.product?.nom ?? '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{l.quantite}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatFCFA(l.prixUnitaireHt ?? l.prixUnitaire ?? 0)}</td>
                      <td className="px-4 py-3 text-right text-on-surface-variant tabular-nums">{l.tauxTaxe ?? 0}%</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">{formatFCFA(l.totalLigneHT ?? l.sousTotal ?? (l.quantite * (l.prixUnitaireHt ?? l.prixUnitaire ?? 0)))}</td>
                      {canEditLines && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => openEditLine(l)} className="text-on-surface-variant hover:text-primary" title="Modifier"><IconEdit /></button>
                            <button onClick={() => deleteLineMutation.mutate(l.id)} disabled={deleteLineMutation.isPending} className="text-on-surface-variant hover:text-danger-text disabled:opacity-40" title="Supprimer"><IconTrash /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Historique paiements */}
        <section className="card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Paiements reçus</h2>
            {invoice.statut === 'envoyee' && (invoice as any).paymentStatus !== 'payee' && canWriteCommercial && (
              <button onClick={() => setShowPayModal(true)} className="text-xs text-primary font-medium hover:underline">
                + Enregistrer paiement
              </button>
            )}
          </div>
          {paiements.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Aucun paiement enregistré.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {paiements.map((p: any, i: number) => (
                <li key={i} className="py-2.5 flex justify-between items-center text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium tabular-nums">{formatFCFA(p.montant)}</span>
                    <span className="text-xs text-on-surface-variant">{p.moyen ?? 'especes'} · {formatDate(p.datePaiement ?? p.createdAt)}</span>
                    {p.reference && <span className="text-xs text-on-surface-variant">{p.reference}</span>}
                  </div>
                  {p.id && (
                    <button
                      onClick={() => downloadReceipt(p.id)}
                      className="text-xs text-primary hover:underline"
                    >
                      Reçu PDF
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {/* Modal ligne */}
      {showLineModal && (
        <div className="modal-backdrop">
          <div className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-5">
            <h2 className="text-base font-semibold">{editingLine ? 'Modifier la ligne' : 'Ajouter une ligne'}</h2>
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-medium text-on-surface-variant mb-1">Désignation *</label>
                <input
                  type="text"
                  value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                  placeholder="Description du produit ou service"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Quantité *</label>
                  <input type="number" min={0.01} step={0.01} value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Prix unitaire HT *</label>
                  <input type="number" min={0} step={1} value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
              <div className="w-1/2">
                <label className="block text-xs font-medium text-on-surface-variant mb-1">TVA (%)</label>
                <input type="number" min={0} max={100} step={0.5} value={lineForm.tva ?? 0}
                  onChange={(e) => setLineForm((f) => ({ ...f, tva: Number(e.target.value) }))}
                  className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
              </div>
              <div className="rounded-lg bg-surface-container-low px-4 py-2 text-sm flex justify-between">
                <span className="text-on-surface-variant">Total HT estimé</span>
                <span className="font-semibold tabular-nums">{`${Math.round(lineForm.quantite * lineForm.prixUnitaire).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`}</span>
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-1">
              <button onClick={closeLineModal} className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium hover:bg-surface-container-low">Annuler</button>
              <button onClick={submitLine} disabled={lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-60">
                {lineBusy ? 'Enregistrement…' : editingLine ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal paiement */}
      {showPayModal && (
        <div className="modal-backdrop">
          <div className="bg-surface rounded-2xl shadow-xl w-full max-w-sm flex flex-col gap-5 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Enregistrer un paiement</h2>
              <button onClick={() => setShowPayModal(false)} className="text-on-surface-variant hover:text-on-surface text-xl leading-none">&times;</button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface-variant">Montant reçu (FCFA)</label>
                <input
                  type="number"
                  min={1}
                  value={payForm.montant || ''}
                  onChange={(e) => setPayForm((f) => ({ ...f, montant: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  placeholder={`Max: ${formatFCFA((invoice as any).soldeRestant ?? invoice.totalTTC)}`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface-variant">Mode de paiement</label>
                <select
                  value={payForm.moyen}
                  onChange={(e) => setPayForm((f) => ({ ...f, moyen: e.target.value as PaymentPayload['moyen'] }))}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement bancaire</option>
                  <option value="cheque">Chèque</option>
                  <option value="mobile_money">Mobile Money (Wave / Orange)</option>
                  <option value="autre">Autre</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface-variant">Référence (optionnel)</label>
                <input
                  type="text"
                  value={payForm.reference}
                  onChange={(e) => setPayForm((f) => ({ ...f, reference: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  placeholder="N° virement, reçu…"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => setShowPayModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-on-surface-variant hover:bg-surface-container"
              >
                Annuler
              </button>
              <button
                onClick={() => payMutation.mutate(payForm)}
                disabled={payMutation.isPending || !payForm.montant}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50"
              >
                {payMutation.isPending ? 'Enregistrement…' : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
