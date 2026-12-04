import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import type { Simulation } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

export default function SimulationsListPage() {
  const navigate = useNavigate()
  const { isPro } = usePermissions()
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['simulations'],
    queryFn: () => profitabilityApi.listSimulations({ limit: 100 }).then((r) => r.data),
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['simulations'] })

  const archiveMutation = useMutation({
    mutationFn: (id: number) => profitabilityApi.archiveSimulation(id),
    onSuccess: invalidate,
  })
  const restoreMutation = useMutation({
    mutationFn: (id: number) => profitabilityApi.restoreSimulation(id),
    onSuccess: invalidate,
  })
  const duplicateMutation = useMutation({
    mutationFn: (id: number) => profitabilityApi.duplicateSimulation(id),
    onSuccess: (res) => {
      invalidate()
      const newId = (res.data as any)?.id
      if (newId) navigate(`/profitability/simulations/${newId}`)
    },
  })

  const sims: Simulation[] = (data as any)?.data ?? (Array.isArray(data) ? data : [])
  const actives = sims.filter((s) => !s.archive)
  const archived = sims.filter((s) => s.archive)

  if (!isPro) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
        <p className="text-sm font-semibold">Fonctionnalité Pro+</p>
        <p className="text-xs text-on-surface-variant">Les simulations de rentabilité sont disponibles à partir du plan Pro.</p>
        <button onClick={() => navigate('/settings?tab=subscription')} className="text-xs text-primary hover:underline">
          Voir les plans →
        </button>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => navigate('/profitability')} className="text-xs text-primary hover:underline">← Santé financière</button>
          <span className="text-on-surface-variant text-xs">/</span>
          <h1 className="text-xl font-semibold">Simulations de rentabilité</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[11px] font-semibold">Pro+</span>
        </div>
        <button
          onClick={() => navigate('/profitability/simulations/new')}
          className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-medium"
        >
          + Nouvelle simulation
        </button>
      </header>

      <main className="flex-1 p-4 lg:p-6 flex flex-col gap-5 max-w-5xl w-full mx-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48 text-sm text-on-surface-variant">Chargement…</div>
        ) : actives.length === 0 ? (
          <div className="card p-10 flex flex-col items-center gap-3 text-center">
            <p className="text-sm font-semibold">Aucune simulation</p>
            <p className="text-xs text-on-surface-variant max-w-sm">
              Créez votre première simulation pour calculer la rentabilité d'un produit ou d'une activité.
            </p>
            <button
              onClick={() => navigate('/profitability/simulations/new')}
              className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-medium mt-1"
            >
              + Nouvelle simulation
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {actives.map((sim) => (
              <SimCard
                key={sim.id}
                sim={sim}
                onEdit={() => navigate(`/profitability/simulations/${sim.id}`)}
                onAnalysis={() => navigate(`/profitability/simulations/${sim.id}/analysis`)}
                onDuplicate={() => duplicateMutation.mutate(sim.id)}
                onArchive={() => { if (confirm(`Archiver « ${sim.nom} » ?`)) archiveMutation.mutate(sim.id) }}
              />
            ))}
          </div>
        )}

        {archived.length > 0 && (
          <details className="mt-2">
            <summary className="text-xs font-medium text-on-surface-variant cursor-pointer hover:text-on-surface">
              Archives ({archived.length})
            </summary>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
              {archived.map((sim) => (
                <div key={sim.id} className="card p-4 opacity-60 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{sim.nom}</p>
                    <p className="text-xs text-on-surface-variant">{formatDate(sim.createdAt)}</p>
                  </div>
                  <button
                    onClick={() => restoreMutation.mutate(sim.id)}
                    disabled={restoreMutation.isPending}
                    className="text-xs text-primary hover:underline"
                  >
                    Restaurer
                  </button>
                </div>
              ))}
            </div>
          </details>
        )}
      </main>
    </div>
  )
}

function SimCard({
  sim, onEdit, onAnalysis, onDuplicate, onArchive,
}: {
  sim: Simulation
  onEdit: () => void
  onAnalysis: () => void
  onDuplicate: () => void
  onArchive: () => void
}) {
  const totalCosts = ((sim as any).couts ?? (sim as any).costs ?? []).reduce(
    (s: number, c: any) => s + (c.montant ?? 0), 0,
  )
  const prixVente = sim.prixVente ?? 0
  const quantite = sim.quantite ?? 0
  const unitProfit = totalCosts && quantite ? prixVente - totalCosts / quantite : null
  const margin = unitProfit !== null && prixVente > 0 ? (unitProfit / prixVente) * 100 : null

  const statusCls =
    margin === null ? 'bg-surface-container text-on-surface-variant' :
    margin <= 0 ? 'bg-danger-container text-on-danger-container' :
    margin < 15 ? 'bg-warning-container text-on-warning-container' :
    'bg-success-container text-on-success-container'

  return (
    <article className="card p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold flex-1 leading-snug">{sim.nom}</h3>
        {margin !== null && (
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${statusCls}`}>
            {margin <= 0 ? 'Déficitaire' : margin < 15 ? 'Marge faible' : 'Rentable'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div>
          <p className="text-on-surface-variant font-medium uppercase tracking-wide text-[10px]">Prix vente</p>
          <p className="font-semibold tabular-nums mt-0.5">{formatFCFA(prixVente)}</p>
        </div>
        <div>
          <p className="text-on-surface-variant font-medium uppercase tracking-wide text-[10px]">Volume / mois</p>
          <p className="font-semibold tabular-nums mt-0.5">{quantite} unités</p>
        </div>
        {margin !== null && (
          <div>
            <p className="text-on-surface-variant font-medium uppercase tracking-wide text-[10px]">Marge nette</p>
            <p className={`font-semibold tabular-nums mt-0.5 ${margin <= 0 ? 'text-danger-text' : margin < 15 ? 'text-warning-text' : 'text-success-text'}`}>
              {margin.toFixed(1)} %
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant">
        <button onClick={onEdit} className="px-3 py-1.5 rounded border border-outline-variant text-xs font-medium hover:bg-surface-container-low">
          Modifier
        </button>
        <button onClick={onAnalysis} className="px-3 py-1.5 rounded bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20">
          Analyse avancée
        </button>
        <button onClick={onDuplicate} className="text-xs text-on-surface-variant hover:text-on-surface ml-auto">Dupliquer</button>
        <button onClick={onArchive} className="text-xs text-on-surface-variant hover:text-danger-text">Archiver</button>
      </div>
    </article>
  )
}
