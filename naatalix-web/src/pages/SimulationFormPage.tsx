import { useMemo, useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'

const formatFCFA = (n: number) => {
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${abs} FCFA`
}

const COSTS_DEF = [
  { key: 'achat',      libelle: "Prix d'achat fournisseur",  categorie: 'achat',      type: 'variable' as const },
  { key: 'transport',  libelle: 'Transport & manutention',   categorie: 'transport',  type: 'variable' as const },
  { key: 'loyer',      libelle: 'Loyer & entrepôt',          categorie: 'loyer',      type: 'fixe'     as const },
  { key: 'salaires',   libelle: 'Salaires & charges',        categorie: 'salaires',   type: 'fixe'     as const },
]

function findCostId(rawCosts: any[], def: typeof COSTS_DEF[0]): number | null {
  const found = rawCosts.find(
    (c: any) => c.categorie === def.categorie || c.libelle === def.libelle,
  )
  return found?.id ?? null
}
function findCostAmount(rawCosts: any[], def: typeof COSTS_DEF[0]): number {
  const found = rawCosts.find(
    (c: any) => c.categorie === def.categorie || c.libelle === def.libelle,
  )
  return found?.montant ?? 0
}

export default function SimulationFormPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isEdit = !!id && id !== 'new'
  const numId = isEdit ? Number(id) : null

  const [nom, setNom] = useState('Nouvelle simulation')
  const [prixVente, setPrixVente] = useState(25000)
  const [quantite, setQuantite] = useState(100)
  const [achat, setAchat] = useState(15000)
  const [transport, setTransport] = useState(1000)
  const [loyer, setLoyer] = useState(200000)
  const [salaires, setSalaires] = useState(150000)
  const [costIds, setCostIds] = useState<Record<string, number | null>>({})
  const [saving, setSaving] = useState(false)

  const { data: existing } = useQuery({
    queryKey: ['simulation', numId],
    queryFn: () => profitabilityApi.getSimulation(numId!).then((r) => r.data),
    enabled: !!numId,
  })

  useEffect(() => {
    if (!existing) return
    const sim = existing as any
    setNom(sim.nom ?? '')
    setPrixVente(sim.prixVente ?? 0)
    setQuantite(sim.quantite ?? 100)
    const rawCosts = sim.couts ?? sim.costs ?? []
    setAchat(findCostAmount(rawCosts, COSTS_DEF[0]))
    setTransport(findCostAmount(rawCosts, COSTS_DEF[1]))
    setLoyer(findCostAmount(rawCosts, COSTS_DEF[2]))
    setSalaires(findCostAmount(rawCosts, COSTS_DEF[3]))
    setCostIds({
      achat:     findCostId(rawCosts, COSTS_DEF[0]),
      transport: findCostId(rawCosts, COSTS_DEF[1]),
      loyer:     findCostId(rawCosts, COSTS_DEF[2]),
      salaires:  findCostId(rawCosts, COSTS_DEF[3]),
    })
  }, [existing])

  const results = useMemo(() => {
    const vol = Math.max(1, quantite)
    const variableUnit = achat + transport
    const totalFixed = loyer + salaires
    const fixedPerUnit = totalFixed / vol
    const fullUnitCost = variableUnit + fixedPerUnit
    const unitProfit = prixVente - fullUnitCost
    const netMarginPct = prixVente > 0 ? (unitProfit / prixVente) * 100 : 0
    const roiPct = fullUnitCost > 0 ? (unitProfit / fullUnitCost) * 100 : 0
    const unitContribution = prixVente - variableUnit
    const breakEvenUnits = unitContribution > 0 ? Math.ceil(totalFixed / unitContribution) : null
    const breakEvenRevenue = breakEvenUnits !== null ? breakEvenUnits * prixVente : null

    const status =
      unitProfit <= 0
        ? { label: 'Déficitaire', badgeCls: 'bg-danger-container text-on-danger-container', profitCls: 'text-danger-text', cardBg: 'bg-danger-container' }
        : netMarginPct < 15
        ? { label: 'Marge faible', badgeCls: 'bg-warning-container text-on-warning-container', profitCls: 'text-warning-text', cardBg: 'bg-warning-container' }
        : { label: 'Rentable', badgeCls: 'bg-success-container text-on-success-container', profitCls: 'text-success-text', cardBg: 'bg-success-container' }

    return { fullUnitCost, unitProfit, netMarginPct, roiPct,
      floorPrice: fullUnitCost, recommendedPrice: fullUnitCost / 0.8, premiumPrice: fullUnitCost / 0.7,
      breakEvenUnits, breakEvenRevenue, status }
  }, [prixVente, quantite, achat, transport, loyer, salaires])

  const costAmounts: Record<string, number> = { achat, transport, loyer, salaires }

  const handleSave = async () => {
    setSaving(true)
    try {
      let simId = numId
      if (!isEdit) {
        const res = await profitabilityApi.createSimulation({ nom, prixVente, quantite })
        simId = (res.data as any).id
      } else {
        await profitabilityApi.updateSimulation(simId!, { nom, prixVente, quantite })
      }
      await Promise.all(
        COSTS_DEF.map((def) => {
          const montant = costAmounts[def.key]
          const existingId = costIds[def.key]
          if (existingId) {
            return profitabilityApi.updateCost(simId!, existingId, { montant })
          }
          return profitabilityApi.addCost(simId!, { libelle: def.libelle, categorie: def.categorie, type: def.type, montant })
        }),
      )
      qc.invalidateQueries({ queryKey: ['simulations'] })
      navigate(`/profitability/simulations/${simId}`)
    } finally {
      setSaving(false)
    }
  }

  const Field = ({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) => (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-on-surface-variant">{label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm tabular-nums focus:outline-none focus:border-primary text-right"
      />
    </label>
  )

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/profitability/simulations')}
            className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z" clipRule="evenodd" />
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold truncate">Simulation : {nom || 'Sans titre'}</h1>
            <p className="text-xs text-on-surface-variant">Calcul automatique — coûts, prix conseillés, point mort</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isEdit && (
            <button
              onClick={() => navigate(`/profitability/simulations/${id}/analysis`)}
              className="px-3 py-2 rounded border border-outline-variant bg-surface-container-lowest text-xs font-medium text-on-surface hover:bg-surface-container-low"
            >
              Analyse avancée
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || !nom.trim()}
            className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold disabled:opacity-60"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Gauche — Saisie */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Section 1 */}
          <section className="card p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold">1. Hypothèses commerciales</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 sm:col-span-2">
                <span className="text-xs font-medium text-on-surface-variant">Nom de la simulation *</span>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-outline-variant bg-surface-container-lowest text-sm focus:outline-none focus:border-primary"
                />
              </label>
              <Field label="Prix de vente unitaire (FCFA)" value={prixVente} onChange={setPrixVente} />
              <Field label="Volume mensuel estimé (unités)" value={quantite} onChange={setQuantite} />
            </div>
          </section>

          {/* Section 2 */}
          <section className="card p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold">2. Coûts variables (par unité)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Prix d'achat fournisseur (FCFA)" value={achat} onChange={setAchat} />
              <Field label="Transport & manutention (FCFA)" value={transport} onChange={setTransport} />
            </div>
          </section>

          {/* Section 3 */}
          <section className="card p-5 flex flex-col gap-4">
            <h2 className="text-sm font-semibold">3. Coûts fixes mensuels</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Loyer & entrepôt (FCFA)" value={loyer} onChange={setLoyer} />
              <Field label="Salaires & charges (FCFA)" value={salaires} onChange={setSalaires} />
            </div>
          </section>
        </div>

        {/* Droite — Résultats */}
        <aside className="lg:col-span-5 flex flex-col gap-4 lg:sticky lg:top-20">
          <section className="card p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-semibold">Résultats calculés</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${results.status.badgeCls}`}>
                {results.status.label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-on-surface-variant">Coût unitaire complet</span>
                <p className="text-sm font-bold tabular-nums mt-0.5">{formatFCFA(results.fullUnitCost)}</p>
              </div>
              <div className={`p-3 rounded-lg flex flex-col gap-0.5 ${results.status.cardBg}`}>
                <span className="text-[11px] font-medium text-on-surface-variant">Bénéfice unitaire</span>
                <p className={`text-sm font-bold tabular-nums mt-0.5 ${results.status.profitCls}`}>{formatFCFA(results.unitProfit)}</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-on-surface-variant">Marge nette</span>
                <p className="text-sm font-bold tabular-nums mt-0.5">{results.netMarginPct.toFixed(1)} %</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low flex flex-col gap-0.5">
                <span className="text-[11px] font-medium text-on-surface-variant">ROI mensuel</span>
                <p className="text-sm font-bold text-primary tabular-nums mt-0.5">{results.roiPct.toFixed(1)} %</p>
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
              <h3 className="text-xs font-medium text-on-surface-variant">Prix conseillés</h3>
              <div className="flex justify-between text-xs">
                <span className="text-on-surface-variant">Plancher (marge 0 %)</span>
                <span className="font-semibold tabular-nums">{formatFCFA(results.floorPrice)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-primary font-medium">Recommandé (marge 20 %)</span>
                <span className="font-semibold text-primary tabular-nums">{formatFCFA(results.recommendedPrice)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-on-surface-variant">Premium (marge 30 %)</span>
                <span className="font-semibold tabular-nums">{formatFCFA(results.premiumPrice)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
              <h3 className="text-xs font-medium text-on-surface-variant">Point mort (seuil de rentabilité)</h3>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-on-surface-variant">Volume minimum</span>
                <span className="text-lg font-black text-primary tabular-nums">
                  {results.breakEvenUnits !== null ? `${results.breakEvenUnits} u./mois` : 'Non atteint'}
                </span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-xs text-on-surface-variant">CA minimum</span>
                <span className="text-sm font-semibold tabular-nums">
                  {results.breakEvenRevenue !== null ? formatFCFA(results.breakEvenRevenue) : '—'}
                </span>
              </div>
            </div>
          </section>
        </aside>
      </main>
    </div>
  )
}
