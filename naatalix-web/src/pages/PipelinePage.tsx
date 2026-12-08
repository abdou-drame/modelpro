import { useState, useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { pipelineStagesApi, opportunitiesApi, customersApi } from '@/lib/api'
import type { PipelineStage, Opportunity, CreateOpportunityPayload } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const EMPTY_FORM: CreateOpportunityPayload = {
  nom: '',
  customerId: 0,
  valeur: 0,
  probabilite: 20,
  stageId: 0,
}

export default function PipelinePage() {
  const { isPro } = usePermissions()
  const qc = useQueryClient()

  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [dragOverStage, setDragOverStage] = useState<number | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<CreateOpportunityPayload>(EMPTY_FORM)

  if (!isPro) return <Navigate to="/dashboard" replace />

  const { data: stagesRes } = useQuery({
    queryKey: ['pipeline-stages'],
    queryFn: () => pipelineStagesApi.list().then((r) => r.data),
  })

  const { data: oppsRes, isLoading } = useQuery({
    queryKey: ['opportunities'],
    queryFn: () => opportunitiesApi.list({ page: 1, limit: 200 }).then((r) => r.data),
  })

  const { data: customersRes } = useQuery({
    queryKey: ['customers-mini'],
    queryFn: () => customersApi.list({ page: 1, limit: 200 }).then((r) => r.data),
    enabled: showModal,
  })

  const stages: PipelineStage[] = stagesRes ?? []
  const opps: Opportunity[]     = oppsRes?.data ?? []
  const customers                = customersRes?.data ?? []

  const weightedForecast = useMemo(
    () => opps.filter((o) => o.statut === 'ouverte').reduce((s, o) => s + (o.valeur * o.probabilite) / 100, 0),
    [opps],
  )

  const invalidate = () => qc.invalidateQueries({ queryKey: ['opportunities'] })

  const moveMutation = useMutation({
    mutationFn: ({ id, stageId }: { id: number; stageId: number }) =>
      opportunitiesApi.moveStage(id, stageId),
    onSuccess: invalidate,
  })

  const createMutation = useMutation({
    mutationFn: (data: CreateOpportunityPayload) => opportunitiesApi.create(data),
    onSuccess: () => { invalidate(); setShowModal(false); setForm(EMPTY_FORM) },
  })

  function handleDrop(targetStageId: number) {
    if (!draggedId) return
    const opp = opps.find((o) => o.id === draggedId)
    if (opp && opp.stageId !== targetStageId) {
      moveMutation.mutate({ id: draggedId, stageId: targetStageId })
    }
    setDraggedId(null)
    setDragOverStage(null)
  }

  function openModal(stageId?: number) {
    setForm({ ...EMPTY_FORM, stageId: stageId ?? stages[0]?.id ?? 0 })
    setShowModal(true)
  }

  const oppsByStage = (stageId: number) => opps.filter((o) => o.stageId === stageId)

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">Pipeline Commercial</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[11px] font-semibold">Pro+</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3 py-1.5 rounded bg-primary-container/40 border border-primary/20 flex items-center gap-2">
            <span className="text-[11px] font-semibold text-primary">Prévision pondérée :</span>
            <span className="text-sm font-bold text-primary tabular-nums">{formatFCFA(weightedForecast)}</span>
          </div>
          <button
            onClick={() => openModal()}
            className="px-3 py-1.5 rounded bg-primary text-on-primary text-xs font-medium"
          >
            + Nouvelle opportunité
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 overflow-x-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48 text-sm text-on-surface-variant">Chargement…</div>
        ) : stages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-2 text-sm text-on-surface-variant">
            <p>Aucune étape configurée pour le pipeline.</p>
          </div>
        ) : (
          <div
            className="flex gap-3 items-start"
            style={{ minWidth: `${stages.length * 240}px` }}
          >
            {stages.map((stage) => {
              const stageOpps = oppsByStage(stage.id)
              const isOver    = dragOverStage === stage.id

              return (
                <section
                  key={stage.id}
                  onDragOver={(e) => { e.preventDefault(); setDragOverStage(stage.id) }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={() => handleDrop(stage.id)}
                  className={`flex-1 min-w-[220px] rounded-xl p-2.5 flex flex-col gap-2 border min-h-[240px] transition-colors ${
                    isOver
                      ? 'bg-primary-container/30 border-primary/40'
                      : 'bg-surface-container-low border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 mb-1">
                    <h2 className="text-sm font-semibold text-on-surface">{stage.nom}</h2>
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold tabular-nums">
                        {stageOpps.length}
                      </span>
                      <button
                        onClick={() => openModal(stage.id)}
                        className="text-on-surface-variant hover:text-primary transition-colors text-base leading-none"
                        title="Ajouter dans cette étape"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {stageOpps.length === 0 ? (
                    <p className="text-xs text-outline text-center py-8">Aucune opportunité</p>
                  ) : (
                    stageOpps.map((opp) => (
                      <article
                        key={opp.id}
                        draggable
                        onDragStart={() => setDraggedId(opp.id)}
                        onDragEnd={() => { setDraggedId(null); setDragOverStage(null) }}
                        className={`bg-surface-container-lowest border rounded-lg p-3 shadow-sm flex flex-col gap-1.5 cursor-grab active:cursor-grabbing transition-all ${
                          draggedId === opp.id
                            ? 'opacity-40 scale-95'
                            : 'border-outline-variant hover:border-primary/60'
                        }`}
                      >
                        <h3 className="text-sm font-semibold text-on-surface leading-snug">{opp.nom}</h3>
                        {opp.customer && (
                          <p className="text-xs text-on-surface-variant truncate">{opp.customer.nom}</p>
                        )}
                        <div className="flex items-center justify-between pt-1.5 border-t border-outline-variant">
                          <span className="text-xs font-semibold text-primary tabular-nums">
                            {formatFCFA(opp.valeur)}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                            opp.probabilite >= 80
                              ? 'bg-success-container text-on-success-container'
                              : opp.probabilite === 0
                              ? 'bg-danger-container text-on-danger-container'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}>
                            {opp.probabilite}%
                          </span>
                        </div>
                      </article>
                    ))
                  )}
                </section>
              )
            })}
          </div>
        )}
      </main>

      {showModal && (
        <div className="modal-backdrop">
          <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md flex flex-col gap-5 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Nouvelle opportunité</h2>
              <button onClick={() => setShowModal(false)} className="text-on-surface-variant hover:text-on-surface text-xl leading-none">&times;</button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface-variant">Titre</label>
                <input
                  type="text"
                  value={form.nom}
                  onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  placeholder="Ex : Contrat annuel IT"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-on-surface-variant">Client</label>
                <select
                  value={form.customerId}
                  onChange={(e) => setForm((f) => ({ ...f, customerId: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <option value={0}>— Sélectionner un client —</option>
                  {customers.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.nom}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface-variant">Montant (FCFA)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.valeur || ''}
                    onChange={(e) => setForm((f) => ({ ...f, valeur: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                    placeholder="0"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface-variant">Probabilité (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.probabilite}
                    onChange={(e) => setForm((f) => ({ ...f, probabilite: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface-variant">Étape</label>
                  <select
                    value={form.stageId}
                    onChange={(e) => setForm((f) => ({ ...f, stageId: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>{s.nom}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-on-surface-variant">Prochaine action</label>
                  <input
                    type="date"
                    value={form.dateProchaineAction ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, dateProchaineAction: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-on-surface-variant hover:bg-surface-container"
              >
                Annuler
              </button>
              <button
                onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending || !form.nom || !form.stageId}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-50"
              >
                {createMutation.isPending ? 'Création…' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
