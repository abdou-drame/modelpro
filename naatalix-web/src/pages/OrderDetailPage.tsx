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

const STATUT: Record<string, { label: string; cls: string }> = {
  brouillon:       { label: 'Brouillon',       cls: 'bg-surface-container text-on-surface-variant' },
  confirmee:       { label: 'Confirmée',        cls: 'bg-primary-container text-primary' },
  en_preparation:  { label: 'En préparation',   cls: 'bg-warning-container text-on-warning-container' },
  expediee:        { label: 'Expédiée',         cls: 'bg-primary-container text-primary' },
  livree:          { label: 'Livrée',           cls: 'bg-success-container text-on-success-container' },
  annulee:         { label: 'Annulée',          cls: 'bg-surface-container text-outline' },
}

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

  const openAdd = () => { setEditingLine(null); setLineForm(EMPTY_LINE); setShowLineModal(true) }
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
    return <div className="flex-1 flex items-center justify-center h-64 text-sm text-on-surface-variant">Chargement…</div>
  }

  if (!order) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-sm font-semibold">Commande introuvable</p>
        <button onClick={() => navigate('/erp/orders')} className="text-xs text-primary hover:underline">← Retour aux commandes</button>
      </div>
    )
  }

  const o          = order as any
  const statutMeta = STATUT[o.statut] ?? { label: o.statut, cls: 'bg-surface-container text-on-surface-variant' }
  const lignes     = o.lignes ?? []
  const paiements  = o.paiements ?? []
  const isBusy     = confirmMutation.isPending || prepareMutation.isPending || deliverMutation.isPending || cancelMutation.isPending || invoiceMutation.isPending
  const canEditLines = canWriteCommercial && o.statut === 'brouillon'
  const lineBusy   = addLineMutation.isPending || updateLineMutation.isPending

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="sticky top-0 z-10 bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => navigate('/erp/orders')} className="text-xs text-primary hover:underline">← Commandes</button>
          <span className="text-on-surface-variant text-xs">/</span>
          <h1 className="font-mono text-lg font-semibold text-primary">{o.numero ?? `#${numId}`}</h1>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statutMeta.cls}`}>{statutMeta.label}</span>
        </div>

        {canWriteCommercial && (
          <div className="flex flex-wrap items-center gap-2">
            {o.statut === 'brouillon' && (
              <button onClick={() => confirmMutation.mutate()} disabled={isBusy}
                className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium disabled:opacity-60">
                {confirmMutation.isPending ? '…' : 'Confirmer'}
              </button>
            )}
            {o.statut === 'confirmee' && (
              <button onClick={() => prepareMutation.mutate()} disabled={isBusy}
                className="px-3 py-1.5 rounded bg-warning-container text-on-warning-container text-xs font-medium disabled:opacity-60">
                {prepareMutation.isPending ? '…' : 'Mettre en préparation'}
              </button>
            )}
            {o.statut === 'en_preparation' && (
              <button onClick={() => deliverMutation.mutate()} disabled={isBusy}
                className="px-3 py-1.5 rounded bg-success-container text-on-success-container text-xs font-medium disabled:opacity-60">
                {deliverMutation.isPending ? '…' : 'Marquer livré'}
              </button>
            )}
            {(o.statut === 'livree' || o.statut === 'confirmee') && (
              <button onClick={() => invoiceMutation.mutate()} disabled={isBusy}
                className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium disabled:opacity-60">
                {invoiceMutation.isPending ? '…' : 'Générer facture'}
              </button>
            )}
            {o.statut !== 'annulee' && o.statut !== 'livree' && (
              <button onClick={() => cancelMutation.mutate()} disabled={isBusy}
                className="px-3 py-1.5 rounded border border-danger-text text-danger-text text-xs font-medium hover:bg-danger-container/30 disabled:opacity-60">
                {cancelMutation.isPending ? '…' : 'Annuler'}
              </button>
            )}
            <button
              onClick={() => ordersApi.getPdf(numId).then((r) => {
                const url = URL.createObjectURL(r.data as Blob)
                Object.assign(document.createElement('a'), { href: url, download: `${o.numero ?? numId}.pdf` }).click()
                URL.revokeObjectURL(url)
              })}
              className="px-3 py-1.5 rounded border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
            >
              Télécharger PDF
            </button>
            <button
              onClick={() => ordersApi.getDeliveryNote(numId).then((r) => {
                const url = URL.createObjectURL(r.data as Blob)
                Object.assign(document.createElement('a'), { href: url, download: `BL-${o.numero ?? numId}.pdf` }).click()
                URL.revokeObjectURL(url)
              })}
              className="px-3 py-1.5 rounded border border-outline-variant text-xs font-medium hover:bg-surface-container-low"
            >
              Bon de livraison
            </button>
          </div>
        )}
      </header>

      <main className="flex-1 p-4 lg:p-6 max-w-5xl w-full mx-auto flex flex-col gap-5">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Infos */}
          <section className="card p-5 flex flex-col gap-4 lg:col-span-2">
            <h2 className="text-sm font-semibold">Informations</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Client</dt>
                <dd className="mt-0.5 font-medium">{o.customer?.nom ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Référence</dt>
                <dd className="mt-0.5 font-mono font-medium">{o.numero ?? `#${numId}`}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Date commande</dt>
                <dd className="mt-0.5">{formatDate(o.dateCommande ?? o.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Livraison prévue</dt>
                <dd className="mt-0.5">{formatDate(o.dateLivraisonPrevue)}</dd>
              </div>
              {o.customer?.telephone && (
                <div>
                  <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Tél client</dt>
                  <dd className="mt-0.5">
                    <a href={`tel:${o.customer.telephone}`} className="text-primary hover:underline">{o.customer.telephone}</a>
                  </dd>
                </div>
              )}
              {o.notes && (
                <div className="col-span-2">
                  <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Notes</dt>
                  <dd className="mt-0.5 text-xs text-on-surface-variant whitespace-pre-line">{o.notes}</dd>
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
                <span className="tabular-nums">{formatFCFA(o.sousTotal ?? 0)}</span>
              </div>
              {(o.remiseGlobale ?? 0) > 0 && (
                <div className="flex justify-between text-danger-text">
                  <span>Remise</span>
                  <span className="tabular-nums">- {formatFCFA(o.remiseGlobale)}</span>
                </div>
              )}
              {(o.totalTaxes ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">TVA</span>
                  <span className="tabular-nums">{formatFCFA(o.totalTaxes)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-outline-variant font-bold text-base text-primary">
                <span>Total TTC</span>
                <span className="tabular-nums">{formatFCFA(o.totalTTC ?? 0)}</span>
              </div>
            </div>
          </section>
        </div>

        {/* Lignes */}
        <section className="card overflow-hidden">
          <div className="px-5 py-3 border-b border-outline-variant flex items-center justify-between">
            <h2 className="text-sm font-semibold">Produits commandés ({lignes.length})</h2>
            {canEditLines && (
              <button onClick={openAdd} className="text-xs text-primary font-medium hover:underline">+ Ajouter une ligne</button>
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
                    <th className="px-5 py-2.5 text-left">Produit / Désignation</th>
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
                      <td className="px-5 py-3">
                        <div className="font-medium">{l.designation || l.product?.nom || '—'}</div>
                        {l.product?.reference && (
                          <div className="text-xs text-on-surface-variant">{l.product.reference}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{l.quantite}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatFCFA(l.prixUnitaire ?? l.prixUnitaireHt ?? 0)}</td>
                      <td className="px-4 py-3 text-right text-on-surface-variant tabular-nums">{l.tauxTaxe ?? 0}%</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {formatFCFA(l.totalLigneHT ?? (l.quantite * (l.prixUnitaire ?? l.prixUnitaireHt ?? 0)))}
                      </td>
                      {canEditLines && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => openEdit(l)} className="text-on-surface-variant hover:text-primary"><IconEdit /></button>
                            <button onClick={() => deleteLineMutation.mutate(l.id)} disabled={deleteLineMutation.isPending} className="text-on-surface-variant hover:text-danger-text disabled:opacity-40"><IconTrash /></button>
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

        {/* Paiements */}
        {paiements.length > 0 && (
          <section className="card p-5 flex flex-col gap-3">
            <h2 className="text-sm font-semibold">Paiements ({paiements.length})</h2>
            <ul className="divide-y divide-outline-variant">
              {paiements.map((p: any, i: number) => (
                <li key={i} className="py-2.5 flex justify-between items-center text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium tabular-nums">{formatFCFA(p.montant)}</span>
                    <span className="text-xs text-on-surface-variant">{p.modePaiement ?? 'Virement'} · {formatDate(p.datePaiement ?? p.createdAt)}</span>
                  </div>
                  {p.reference && <span className="text-xs text-on-surface-variant">{p.reference}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Suivi */}
        <section className="card p-5 flex flex-col gap-3">
          <h2 className="text-sm font-semibold">Suivi</h2>
          <ol className="flex flex-col gap-2 border-l-2 border-outline-variant pl-4 text-sm text-on-surface-variant">
            <li><strong className="text-on-surface">Commande créée</strong> · {formatDate(o.dateCommande ?? o.createdAt)}</li>
            {o.statut !== 'brouillon' && (
              <li><strong className="text-on-surface">{statutMeta.label}</strong></li>
            )}
            {o.dateLivraisonPrevue && (
              <li>Livraison prévue : {formatDate(o.dateLivraisonPrevue)}</li>
            )}
          </ol>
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
                <input type="text" value={lineForm.designation}
                  onChange={(e) => setLineForm((f) => ({ ...f, designation: e.target.value }))}
                  className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                  placeholder="Produit ou service" />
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
                <span className="font-semibold tabular-nums">{formatFCFA(lineForm.quantite * lineForm.prixUnitaire)}</span>
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-1">
              <button onClick={closeModal} className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium hover:bg-surface-container-low">Annuler</button>
              <button onClick={submitLine} disabled={lineBusy || !lineForm.designation.trim() || lineForm.quantite <= 0}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-60">
                {lineBusy ? 'Enregistrement…' : editingLine ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
