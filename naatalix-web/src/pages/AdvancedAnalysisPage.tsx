import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'

const formatFCFA = (n: number) => {
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${abs} FCFA`
}

type TabId = 'scenarios' | 'sensitivity' | 'discounts' | 'target'

const TABS: { id: TabId; label: string }[] = [
  { id: 'scenarios',   label: 'Scénarios' },
  { id: 'sensitivity', label: 'Sensibilité' },
  { id: 'discounts',   label: 'Remises' },
  { id: 'target',      label: 'Objectif profit' },
]

export default function AdvancedAnalysisPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const numId = Number(id)

  const [activeTab, setActiveTab] = useState<TabId>('scenarios')
  const [priceDeltaPct, setPriceDeltaPct] = useState(5)
  const [costDeltaPct, setCostDeltaPct] = useState(8)
  const [targetProfit, setTargetProfit] = useState(1_000_000)

  const { data: sim, isLoading } = useQuery({
    queryKey: ['simulation', numId],
    queryFn: () => profitabilityApi.getSimulation(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const { data: scenariosData } = useQuery({
    queryKey: ['simulation-scenarios', numId],
    queryFn: () => profitabilityApi.getScenarios(numId).then((r) => r.data),
    enabled: !!numId && activeTab === 'scenarios',
  })

  const sensitivityMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => profitabilityApi.sensitivityAnalysis(numId, data),
  })
  const discountMutation = useMutation({
    mutationFn: (pct: number) => profitabilityApi.discountSimulation(numId, { remisePct: pct }),
  })
  const targetMutation = useMutation({
    mutationFn: (tp: number) => profitabilityApi.targetProfit(numId, { targetProfit: tp }),
  })

  if (isLoading) {
    return <div className="flex-1 flex items-center justify-center h-48 text-sm text-on-surface-variant">Chargement…</div>
  }
  if (!sim) {
    return <div className="flex-1 flex items-center justify-center h-48 text-sm text-on-surface-variant">Simulation introuvable.</div>
  }

  const simulation = sim as any
  const rawCosts: any[] = simulation.couts ?? simulation.costs ?? []
  const baseVariableCost = rawCosts.filter((c: any) => c.type === 'variable').reduce((s: number, c: any) => s + c.montant, 0)
  const fixedCosts = rawCosts.filter((c: any) => c.type === 'fixe').reduce((s: number, c: any) => s + c.montant, 0)
  const basePrice: number = simulation.prixVente ?? 0
  const baseVolume: number = simulation.quantite ?? 100

  const scenarios: any[] = Array.isArray(scenariosData) ? scenariosData : (scenariosData as any)?.scenarios ?? []
  const senResult = sensitivityMutation.data ? (sensitivityMutation.data.data as any) : null
  const discResult = discountMutation.data ? (discountMutation.data.data as any) : null
  const targResult = targetMutation.data ? (targetMutation.data.data as any) : null

  const localSensitivity = useMemo(() => {
    const newPrice = basePrice * (1 + priceDeltaPct / 100)
    const newCost = baseVariableCost * (1 + costDeltaPct / 100)
    const netProfit = (newPrice - newCost) * baseVolume - fixedCosts
    return { newPrice, newCost, netProfit }
  }, [basePrice, baseVariableCost, baseVolume, fixedCosts, priceDeltaPct, costDeltaPct])

  const localTarget = useMemo(() => {
    const marginPerUnit = basePrice - baseVariableCost
    if (marginPerUnit <= 0) return null
    return Math.ceil((fixedCosts + targetProfit) / marginPerUnit)
  }, [basePrice, baseVariableCost, fixedCosts, targetProfit])

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate(`/profitability/simulations/${id}`)}
            className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z" clipRule="evenodd" />
            </svg>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold">Analyse avancée</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[11px] font-semibold">Pro+</span>
            </div>
            <p className="text-xs text-on-surface-variant truncate">{simulation.nom}</p>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6">
        <div role="tablist" className="flex gap-6 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-3 border-b-2 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto flex flex-col gap-5">

        {/* ── SCÉNARIOS ── */}
        {activeTab === 'scenarios' && (
          <>
            {scenarios.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {scenarios.map((s: any, i: number) => {
                  const isPessimiste = i === 0
                  const isOptimiste  = i === scenarios.length - 1
                  const isBase       = !isPessimiste && !isOptimiste
                  const profit: number = s.resultatNet ?? s.profit ?? 0

                  return (
                    <article
                      key={i}
                      className={`card p-5 flex flex-col gap-3 ${isBase ? 'ring-2 ring-primary' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className="text-sm font-semibold">{s.label ?? (isPessimiste ? 'Pessimiste' : isOptimiste ? 'Optimiste' : 'Réaliste')}</h2>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          isPessimiste ? 'bg-danger-container text-on-danger-container' :
                          isBase ? 'bg-primary-container text-primary' :
                          'bg-success-container text-on-success-container'
                        }`}>
                          {s.variationPct != null ? `${s.variationPct > 0 ? '+' : ''}${s.variationPct} % volume` : isBase ? 'Base' : ''}
                        </span>
                      </div>
                      {s.description && <p className="text-xs text-on-surface-variant">{s.description}</p>}
                      <div className="pt-2 border-t border-outline-variant flex flex-col gap-1">
                        <span className="text-[11px] text-on-surface-variant">Résultat net mensuel</span>
                        <p className={`text-xl font-black tabular-nums ${
                          profit < 0 ? 'text-danger-text' : profit < 500000 ? 'text-warning-text' : 'text-success-text'
                        }`}>
                          {formatFCFA(profit)}
                        </p>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              /* Scénarios locaux (calcul immédiat sans API) */
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'Pessimiste', pct: -20, border: 'border-outline-variant', badgeCls: 'bg-danger-container text-on-danger-container' },
                  { label: 'Réaliste',   pct:   0,  border: 'border-primary',        badgeCls: 'bg-primary-container text-primary',          ring: true },
                  { label: 'Optimiste',  pct: +25,  border: 'border-outline-variant', badgeCls: 'bg-success-container text-on-success-container' },
                ].map((sc) => {
                  const vol = Math.round(baseVolume * (1 + sc.pct / 100))
                  const profit = (basePrice - baseVariableCost) * vol - fixedCosts
                  return (
                    <article key={sc.label} className={`card p-5 flex flex-col gap-3 ${sc.ring ? 'ring-2 ring-primary' : ''}`}>
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className={`text-sm font-semibold ${sc.ring ? 'text-primary' : ''}`}>{sc.label}</h2>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${sc.badgeCls}`}>
                          {sc.pct === 0 ? 'Base' : `${sc.pct > 0 ? '+' : ''}${sc.pct} % volume`}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant">{vol} unités · {formatFCFA(basePrice)} / u.</p>
                      <div className="pt-2 border-t border-outline-variant flex flex-col gap-1">
                        <span className="text-[11px] text-on-surface-variant">Résultat net mensuel estimé</span>
                        <p className={`text-xl font-black tabular-nums ${profit < 0 ? 'text-danger-text' : profit < 500000 ? 'text-warning-text' : 'text-success-text'}`}>
                          {formatFCFA(profit)}
                        </p>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* ── SENSIBILITÉ ── */}
        {activeTab === 'sensitivity' && (
          <section className="card p-6 flex flex-col gap-5">
            <h2 className="text-sm font-semibold">Sensibilité aux variations</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="flex flex-col gap-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-on-surface-variant">Variation prix de vente</span>
                  <span className="font-semibold text-primary tabular-nums">
                    {priceDeltaPct > 0 ? `+${priceDeltaPct}` : priceDeltaPct} %
                  </span>
                </div>
                <input type="range" min={-20} max={20} value={priceDeltaPct}
                  onChange={(e) => setPriceDeltaPct(Number(e.target.value))}
                  className="accent-primary w-full" />
              </label>
              <label className="flex flex-col gap-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-on-surface-variant">Variation coût d'achat</span>
                  <span className="font-semibold text-danger-text tabular-nums">
                    {costDeltaPct > 0 ? `+${costDeltaPct}` : costDeltaPct} %
                  </span>
                </div>
                <input type="range" min={-20} max={20} value={costDeltaPct}
                  onChange={(e) => setCostDeltaPct(Number(e.target.value))}
                  className="accent-primary w-full" />
              </label>
            </div>

            {/* Résultat local immédiat */}
            <div className="p-4 rounded-lg bg-surface-container-low flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] text-on-surface-variant font-medium">Résultat net mensuel estimé</span>
                <p className={`text-xl font-black tabular-nums ${localSensitivity.netProfit >= 0 ? 'text-success-text' : 'text-danger-text'}`}>
                  {formatFCFA(localSensitivity.netProfit)}
                </p>
              </div>
              <p className="text-xs text-on-surface-variant tabular-nums">
                Prix simulé : {formatFCFA(localSensitivity.newPrice)} · Coût : {formatFCFA(localSensitivity.newCost)}
              </p>
            </div>

            {/* Bouton analyse serveur */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => sensitivityMutation.mutate({ priceDeltaPct, costDeltaPct })}
                disabled={sensitivityMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-medium disabled:opacity-60"
              >
                {sensitivityMutation.isPending ? 'Calcul…' : 'Analyser via serveur'}
              </button>
              {senResult && (
                <span className="text-xs text-on-surface-variant">
                  Résultat serveur : <strong className={`${senResult.netProfit >= 0 ? 'text-success-text' : 'text-danger-text'}`}>{formatFCFA(senResult.netProfit ?? senResult.resultat ?? 0)}</strong>
                </span>
              )}
            </div>
          </section>
        )}

        {/* ── REMISES ── */}
        {activeTab === 'discounts' && (
          <section className="card p-6 flex flex-col gap-5">
            <h2 className="text-sm font-semibold">Impact des remises commerciales</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[5, 10, 15].map((pct) => {
                const discountedPrice = basePrice * (1 - pct / 100)
                const fullCost = baseVariableCost + fixedCosts / baseVolume
                const margin = discountedPrice > 0 ? ((discountedPrice - fullCost) / discountedPrice) * 100 : 0
                const cls =
                  margin <= 0 ? 'bg-danger-container text-on-danger-container' :
                  margin < 8  ? 'bg-warning-container text-on-warning-container' :
                  'bg-surface-container-low text-on-surface'
                return (
                  <div key={pct} className={`p-4 rounded-lg ${cls} flex flex-col gap-2`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Remise {pct} %</span>
                      <span className="text-xs font-medium tabular-nums">{formatFCFA(discountedPrice)}</span>
                    </div>
                    <p className="text-lg font-black tabular-nums">
                      Marge : {margin.toFixed(1)} %{margin <= 0 ? ' (Perte)' : ''}
                    </p>
                    <button
                      onClick={() => discountMutation.mutate(pct)}
                      disabled={discountMutation.isPending}
                      className="text-[11px] opacity-70 hover:opacity-100 underline text-left w-fit"
                    >
                      Analyser via serveur
                    </button>
                  </div>
                )
              })}
            </div>
            {discResult && (
              <div className="p-4 rounded-lg bg-surface-container-low text-sm">
                <p className="font-medium mb-1">Résultat serveur</p>
                <pre className="text-xs text-on-surface-variant overflow-x-auto">{JSON.stringify(discResult, null, 2)}</pre>
              </div>
            )}
          </section>
        )}

        {/* ── OBJECTIF PROFIT ── */}
        {activeTab === 'target' && (
          <section className="card p-6 flex flex-col gap-5">
            <h2 className="text-sm font-semibold">Objectif de profit mensuel</h2>
            <div className="max-w-xs flex flex-col gap-1.5">
              <label className="text-xs font-medium text-on-surface-variant">Profit net visé (FCFA)</label>
              <input
                type="number"
                step={50000}
                min={0}
                value={targetProfit}
                onChange={(e) => setTargetProfit(Number(e.target.value))}
                className="border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary text-right tabular-nums"
              />
            </div>

            <div className="p-5 rounded-lg bg-primary/10 border border-primary/20 flex flex-wrap items-center justify-between gap-5">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-on-surface-variant font-medium">Objectif visé</span>
                <p className="text-2xl font-black text-primary tabular-nums">{formatFCFA(targetProfit)} / mois</p>
              </div>
              <div className="flex flex-col gap-0.5 text-right">
                <span className="text-xs text-on-surface-variant font-medium">Volume requis (calcul local)</span>
                <p className="text-2xl font-black tabular-nums">
                  {localTarget !== null ? `${localTarget} unités / mois` : 'Non atteignable'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => targetMutation.mutate(targetProfit)}
                disabled={targetMutation.isPending}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-medium disabled:opacity-60"
              >
                {targetMutation.isPending ? 'Calcul…' : 'Calculer via serveur'}
              </button>
              {targResult && (
                <span className="text-xs text-on-surface-variant">
                  Volume requis (serveur) : <strong>{targResult.volumeRequis ?? targResult.volume ?? '—'} unités</strong>
                </span>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
