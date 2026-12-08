import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import type { FinancialHealthScore } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const APPRECIATION_COLOR: Record<string, string> = {
  Excellente:   'text-success-text',
  Bonne:        'text-success-text',
  Satisfaisante:'text-primary',
  Fragile:      'text-warning-text',
  Critique:     'text-danger-text',
}

const APPRECIATION_BG: Record<string, string> = {
  Excellente:   'bg-success-container',
  Bonne:        'bg-success-container',
  Satisfaisante:'bg-primary-container',
  Fragile:      'bg-warning-container',
  Critique:     'bg-danger-container',
}

const SCORE_DIMENSIONS = [
  { key: 'scoreRentabilite',    label: 'Rentabilité' },
  { key: 'scoreLiquidite',      label: 'Liquidité' },
  { key: 'scoreCreances',       label: 'Créances' },
  { key: 'scorePerformanceCa',  label: 'Performance CA' },
  { key: 'scoreStocks',         label: 'Stocks' },
  { key: 'scoreDettes',         label: 'Dettes' },
] as const

function ScoreBar({ value }: { value: number }) {
  const pct = Math.min(100, Math.max(0, Math.round(value)))
  const color =
    pct >= 70 ? 'bg-success-text' :
    pct >= 40 ? 'bg-warning-text' :
    'bg-danger-text'
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 rounded-full bg-surface-container">
        <div
          className={`h-2 rounded-full transition-all ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="tabular-nums text-sm font-semibold w-10 text-right">{pct}/100</span>
    </div>
  )
}

type Periode = 'mois' | 'trimestre' | 'annee'

function CircularGauge({ score, color }: { score: number; color: string }) {
  const r = 52
  const c = 2 * Math.PI * r
  const offset = c * (1 - Math.min(100, Math.max(0, score)) / 100)
  return (
    <div className="relative w-36 h-36 flex items-center justify-center">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-surface-container" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={offset} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black tabular-nums">{Math.round(score)}</span>
        <span className="text-[11px] font-medium text-on-surface-variant">/100</span>
      </div>
    </div>
  )
}

export default function ProfitabilityPage() {
  const { isPro } = usePermissions()
  const navigate = useNavigate()
  const [periode, setPeriode] = useState<Periode>('mois')

  if (!isPro) return <Navigate to="/dashboard" replace />

  const { data: scoreData, isLoading } = useQuery({
    queryKey: ['profitability-score', periode],
    queryFn: () => profitabilityApi.getScore(periode).then((r) => r.data as FinancialHealthScore),
  })

  const { data: histData } = useQuery({
    queryKey: ['profitability-history'],
    queryFn: () => profitabilityApi.getScoreHistory().then((r) => r.data as FinancialHealthScore[]),
  })

  const history: FinancialHealthScore[] = Array.isArray(histData) ? histData : []

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col font-sans">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <a href="/dashboard" className="text-xs text-primary hover:underline mr-1">← Dashboard</a>
          <h1 className="text-xl font-semibold">Score de Santé Financière</h1>
          <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container text-[11px] font-semibold">
            Pro+
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Période d'analyse"
          className="flex p-1 rounded-lg bg-surface-container-low border border-outline-variant gap-1"
        >
          {(['mois', 'trimestre', 'annee'] as const).map((p) => (
            <button
              key={p}
              role="tab"
              aria-selected={periode === p}
              onClick={() => setPeriode(p)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                periode === p
                  ? 'bg-surface-container-lowest text-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {p === 'mois' ? 'Ce mois' : p === 'trimestre' ? 'Trimestre' : 'Année'}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 p-4 lg:p-6 flex flex-col gap-6 max-w-5xl w-full mx-auto">
        {/* Lien vers les simulations */}
        <div className="flex items-center justify-between">
          <p className="text-xs text-on-surface-variant">Score calculé à partir de vos données ERP & Stock</p>
          <button onClick={() => navigate('/profitability/simulations')} className="text-xs text-primary hover:underline font-medium">
            Simulations de rentabilité →
          </button>
        </div>

        {isLoading ? (
          <div className="p-16 text-center text-sm text-on-surface-variant">Calcul en cours…</div>
        ) : !scoreData ? (
          <div className="card p-8 text-center flex flex-col items-center gap-3">
            <p className="text-sm font-semibold">Données insuffisantes</p>
            <p className="text-xs text-outline max-w-sm">
              Enregistrez des transactions (factures, achats) pour que le score de santé soit calculé.
            </p>
          </div>
        ) : (
          <>
            {/* Score global — jauge circulaire */}
            {(() => {
              const gaugeColor =
                scoreData.appreciation === 'Critique' ? '#C0392B' :
                scoreData.appreciation === 'Fragile'  ? '#E8A020' :
                scoreData.appreciation === 'Satisfaisante' ? '#2D3A8C' :
                '#1A6B44'
              return (
                <div className={`card p-6 flex flex-col sm:flex-row items-center gap-6 ${APPRECIATION_BG[scoreData.appreciation] ?? 'bg-surface-container-low'}`}>
                  <CircularGauge score={scoreData.scoreGlobal} color={gaugeColor} />
                  <div className="flex flex-col gap-2 text-center sm:text-left">
                    <p className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                      Score global — {scoreData.periode}
                    </p>
                    <span className={`self-center sm:self-start px-4 py-1 rounded-full text-sm font-semibold ${APPRECIATION_BG[scoreData.appreciation]} ${APPRECIATION_COLOR[scoreData.appreciation]} border border-current/20`}>
                      {scoreData.appreciation}
                    </span>
                  </div>
                </div>
              )
            })()}

            {/* Dimensions */}
            <section className="card p-5">
              <h2 className="text-sm font-semibold mb-4">Détail par dimension</h2>
              <div className="flex flex-col gap-4">
                {SCORE_DIMENSIONS.map(({ key, label }) => (
                  <div key={key}>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-on-surface-variant">{label}</span>
                    </div>
                    <ScoreBar value={(scoreData as any)[key] ?? 0} />
                  </div>
                ))}
              </div>
            </section>

            {/* Historique */}
            {history.length > 1 && (
              <section className="card p-5">
                <h2 className="text-sm font-semibold mb-4">Historique des scores</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[400px]">
                    <thead>
                      <tr className="border-b border-outline-variant bg-surface-container-low">
                        <th className="py-2 px-4 text-xs font-semibold text-on-surface-variant">Période</th>
                        <th className="py-2 px-4 text-xs font-semibold text-on-surface-variant text-right">Score</th>
                        <th className="py-2 px-4 text-xs font-semibold text-on-surface-variant">Appréciation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant">
                      {history.map((h, i) => (
                        <tr key={i} className="hover:bg-surface-container-low transition-colors">
                          <td className="py-2.5 px-4 text-xs text-on-surface-variant">{h.periode}</td>
                          <td className={`py-2.5 px-4 text-sm font-bold text-right tabular-nums ${APPRECIATION_COLOR[h.appreciation] ?? ''}`}>
                            {Math.round(h.scoreGlobal)}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${APPRECIATION_BG[h.appreciation] ?? ''} ${APPRECIATION_COLOR[h.appreciation] ?? ''}`}>
                              {h.appreciation}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
