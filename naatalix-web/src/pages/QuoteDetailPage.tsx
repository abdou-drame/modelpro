import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { quotesApi } from '@/lib/api'
import type { Quote, QuoteLine } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

type Statut = Quote['statut']

const STATUS_CONFIG: Record<Statut, { label: string; cls: string }> = {
  brouillon: { label: 'Brouillon', cls: 'bg-surface-container text-on-surface-variant' },
  envoye:    { label: 'Envoyé',    cls: 'bg-primary-container text-primary' },
  accepte:   { label: 'Accepté',   cls: 'bg-success-container text-on-success-container' },
  refuse:    { label: 'Refusé',    cls: 'bg-danger-container text-on-danger-container' },
  expire:    { label: 'Expiré',    cls: 'bg-warning-container text-on-warning-container' },
}

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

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

  const openAdd = () => {
    setEditingLine(null)
    setLineForm(EMPTY_LINE)
    setShowLineModal(true)
  }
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
    return <div className="flex-1 flex items-center justify-center h-64 text-sm text-on-surface-variant">Chargement…</div>
  }

  if (!quote) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-sm font-semibold">Devis introuvable</p>
        <button onClick={() => navigate('/erp/quotes')} className="text-xs text-primary hover:underline">← Retour aux devis</button>
      </div>
    )
  }

  const statusMeta  = STATUS_CONFIG[quote.statut] ?? STATUS_CONFIG.brouillon
  const isBusy      = sendMutation.isPending || acceptMutation.isPending || refuseMutation.isPending || expireMutation.isPending || convertMutation.isPending
  const lineBusy    = addLineMutation.isPending || updateLineMutation.isPending
  const lignes      = (quote as any).lignes ?? []
  const canEditLines = canWriteCommercial && quote.statut === 'brouillon'

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/erp/quotes')} className="text-xs text-primary hover:underline">← Devis</button>
          <span className="text-on-surface-variant text-xs">/</span>
          <h1 className="font-mono text-lg font-semibold text-primary">{quote.numero}</h1>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.cls}`}>{statusMeta.label}</span>
        </div>

        {canWriteCommercial && (
          <div className="flex flex-wrap items-center gap-2">
            {quote.statut === 'brouillon' && (
              <button
                onClick={() => sendMutation.mutate()}
                disabled={isBusy}
                className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium disabled:opacity-60"
              >
                {sendMutation.isPending ? 'Envoi…' : 'Envoyer'}
              </button>
            )}
            {quote.statut === 'envoye' && (
              <>
                <button
                  onClick={() => acceptMutation.mutate()}
                  disabled={isBusy}
                  className="px-3 py-1.5 rounded bg-success-container text-on-success-container text-xs font-medium disabled:opacity-60"
                >
                  {acceptMutation.isPending ? '…' : 'Accepté'}
                </button>
                <button
                  onClick={() => refuseMutation.mutate()}
                  disabled={isBusy}
                  className="px-3 py-1.5 rounded border border-danger-text text-danger-text text-xs font-medium hover:bg-danger-container/30 disabled:opacity-60"
                >
                  {refuseMutation.isPending ? '…' : 'Refusé'}
                </button>
              </>
            )}
            {quote.statut === 'accepte' && (
              <button
                onClick={() => convertMutation.mutate()}
                disabled={isBusy}
                className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium disabled:opacity-60"
              >
                {convertMutation.isPending ? '…' : 'Convertir en commande'}
              </button>
            )}
            {(quote.statut === 'brouillon' || quote.statut === 'envoye') && (
              <button
                onClick={() => expireMutation.mutate()}
                disabled={isBusy}
                className="px-3 py-1.5 rounded border border-outline-variant text-on-surface-variant text-xs font-medium hover:bg-surface-container-low disabled:opacity-60"
              >
                {expireMutation.isPending ? '…' : 'Marquer expiré'}
              </button>
            )}
            <button
              onClick={downloadPDF}
              className="px-3 py-1.5 rounded border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
            >
              Télécharger PDF
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 p-4 lg:p-6 max-w-5xl w-full mx-auto flex flex-col gap-5">
        {/* Client + Total */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="card p-5 flex flex-col gap-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">Informations</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Client</dt>
                <dd className="mt-0.5 font-medium">{(quote as any).customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Référence</dt>
                <dd className="mt-0.5 font-mono font-medium">{quote.numero}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Créé le</dt>
                <dd className="mt-0.5">{formatDate(quote.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Validité</dt>
                <dd className="mt-0.5">{formatDate((quote as any).dateValidite)}</dd>
              </div>
              {quote.notes && (
                <div className="col-span-2">
                  <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Notes</dt>
                  <dd className="mt-0.5 text-xs text-on-surface-variant whitespace-pre-line">{quote.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="card p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold">Totaux</h2>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Sous-total HT</span>
                <span className="tabular-nums">{formatFCFA(quote.sousTotal)}</span>
              </div>
              {quote.remiseGlobale > 0 && (
                <div className="flex justify-between text-danger-text">
                  <span>Remise</span>
                  <span className="tabular-nums">- {formatFCFA(quote.remiseGlobale)}</span>
                </div>
              )}
              {quote.totalTaxes > 0 && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">TVA</span>
                  <span className="tabular-nums">{formatFCFA(quote.totalTaxes)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-outline-variant font-bold text-base text-primary">
                <span>Total TTC</span>
                <span className="tabular-nums">{formatFCFA(quote.totalTTC)}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Lignes */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-outline-variant flex items-center justify-between">
            <h2 className="text-sm font-semibold">Lignes ({lignes.length})</h2>
            {canEditLines && (
              <button
                onClick={openAdd}
                className="text-xs text-primary font-medium hover:underline"
              >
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
                    <th className="px-5 py-2.5 text-left">Désignation</th>
                    <th className="px-4 py-2.5 text-right">Qté</th>
                    <th className="px-4 py-2.5 text-right">P.U. HT</th>
                    <th className="px-4 py-2.5 text-right">TVA</th>
                    <th className="px-4 py-2.5 text-right">Total HT</th>
                    {canEditLines && <th className="px-4 py-2.5 text-right w-20" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {lignes.map((l: any, i: number) => (
                    <tr key={l.id ?? i} className="hover:bg-surface-container-low/50">
                      <td className="px-5 py-3 font-medium">{l.designation}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{l.quantite}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatFCFA(l.prixUnitaire)}</td>
                      <td className="px-4 py-3 text-right text-on-surface-variant tabular-nums">{l.tauxTaxe ?? 0}%</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatFCFA(l.totalLigneHT ?? (l.quantite * l.prixUnitaire))}</td>
                      {canEditLines && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openEdit(l)}
                              className="text-on-surface-variant hover:text-primary"
                              title="Modifier"
                            >
                              <IconEdit />
                            </button>
                            <button
                              onClick={() => deleteLineMutation.mutate(l.id)}
                              disabled={deleteLineMutation.isPending}
                              className="text-on-surface-variant hover:text-danger-text disabled:opacity-40"
                              title="Supprimer"
                            >
                              <IconTrash />
                            </button>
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

        {/* Historique */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Historique</h2>
          <ol className="flex flex-col gap-2 border-l-2 border-outline-variant pl-4 text-sm text-on-surface-variant">
            <li><strong className="text-on-surface">Devis créé</strong> · {formatDate(quote.createdAt)}</li>
            {quote.statut !== 'brouillon' && (
              <li>
                <strong className="text-on-surface capitalize">{statusMeta.label}</strong>
              </li>
            )}
          </ol>
        </section>
      </main>

      {/* Modal ligne */}
      {showLineModal && (
        <div className="modal-backdrop">
          <div className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-5">
            <h2 className="text-base font-semibold">
              {editingLine ? 'Modifier la ligne' : 'Ajouter une ligne'}
            </h2>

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
                  <input
                    type="number"
                    min={0.01}
                    step={0.01}
                    value={lineForm.quantite}
                    onChange={(e) => setLineForm((f) => ({ ...f, quantite: Number(e.target.value) }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Prix unitaire HT *</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={lineForm.prixUnitaire}
                    onChange={(e) => setLineForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="w-1/2">
                <label className="block text-xs font-medium text-on-surface-variant mb-1">TVA (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={lineForm.tva ?? 0}
                  onChange={(e) => setLineForm((f) => ({ ...f, tva: Number(e.target.value) }))}
                  className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                />
              </div>

              <div className="rounded-lg bg-surface-container-low px-4 py-2 text-sm flex justify-between">
                <span className="text-on-surface-variant">Total HT estimé</span>
                <span className="font-semibold tabular-nums">{formatFCFA(lineForm.quantite * lineForm.prixUnitaire)}</span>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-1">
              <button
                onClick={closeModal}
                className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium hover:bg-surface-container-low"
              >
                Annuler
              </button>
              <button
                onClick={submitLine}
                disabled={lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-60"
              >
                {lineBusy ? 'Enregistrement…' : editingLine ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
