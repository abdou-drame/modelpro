import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import UpgradePrompt from '@/components/UpgradePrompt'
import {
  ArrowLeft, ChartBar, ArrowsLeftRight, Tag, Target, ClockCounterClockwise,
} from '@phosphor-icons/react'

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmtFCFA = (n: number) => {
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${abs} FCFA`
}

type TabId = 'scenarios' | 'sensitivity' | 'discounts' | 'target' | 'realvsprev'

const TABS: { id: TabId; label: string; Icon: React.ElementType }[] = [
  { id: 'scenarios',   label: 'Scénarios',               Icon: ChartBar },
  { id: 'sensitivity', label: 'Sensibilité',              Icon: ArrowsLeftRight },
  { id: 'discounts',   label: 'Remises',                  Icon: Tag },
  { id: 'target',      label: 'Objectif profit',          Icon: Target },
  { id: 'realvsprev',  label: 'Prévisionnel vs Réel',     Icon: ClockCounterClockwise },
]

function profitColor(v: number) {
  if (v >= 0) return '#15803d'
  return '#dc2626'
}

// ── Shared styles ─────────────────────────────────────────────────────────────
const card: React.CSSProperties = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }
const sectionLabel: React.CSSProperties = { margin: '0 0 20px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }
const btnPrimary: React.CSSProperties = { padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }
const inputCls: React.CSSProperties = { padding: '9px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', color: '#334155', outline: 'none', fontFamily: 'inherit' }
const labelCls: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '5px' }

// ── Scenario card ─────────────────────────────────────────────────────────────
function ScenarioCard({ label, badge, badgeCls, volume, price, profit, isBase }: {
  label: string; badge: string; badgeCls: { bg: string; color: string }
  volume?: number; price?: number; profit: number; isBase?: boolean
}) {
  return (
    <article style={{ background: '#fff', border: `2px solid ${isBase ? 'var(--color-primary)' : '#e9edf5'}`, borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', boxShadow: isBase ? '0 4px 16px rgba(13,148,136,.1)' : '0 1px 3px rgba(0,0,0,.04)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: isBase ? 'var(--color-primary)' : '#1e293b' }}>{label}</h2>
        <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badgeCls.bg, color: badgeCls.color }}>{badge}</span>
      </div>
      {volume !== undefined && price !== undefined && (
        <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>{volume} unités · {fmtFCFA(price)} / u.</p>
      )}
      <div style={{ paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
        <p style={{ margin: '0 0 4px', fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Résultat net mensuel</p>
        <p style={{ margin: 0, fontSize: '24px', fontWeight: 900, color: profitColor(profit) }}>{fmtFCFA(profit)}</p>
      </div>
    </article>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AdvancedAnalysisPage() {
  const { isPro } = usePermissions()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const numId = Number(id)

  const [activeTab, setActiveTab]       = useState<TabId>('scenarios')
  const [priceDeltaPct, setPriceDeltaPct] = useState(5)
  const [costDeltaPct, setCostDeltaPct]   = useState(8)
  const [targetProfit, setTargetProfit]   = useState(1_000_000)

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

  const { data: pvRData, isLoading: pvRLoading, error: pvRError } = useQuery({
    queryKey: ['previsionnel-vs-reel', numId],
    queryFn: () => profitabilityApi.getPrevisionnelVsReel(numId).then((r) => r.data),
    enabled: !!numId && activeTab === 'realvsprev',
    retry: false,
  })

  const simulation = sim as any
  const rawCosts: any[] = simulation?.couts ?? simulation?.costs ?? []
  const baseVariableCost = rawCosts.filter((c: any) => c.type === 'variable').reduce((s: number, c: any) => s + c.montant, 0)
  const fixedCosts = rawCosts.filter((c: any) => c.type === 'fixe').reduce((s: number, c: any) => s + c.montant, 0)
  const basePrice: number = simulation?.prixEnvisage ?? simulation?.prixVente ?? 0
  const baseVolume: number = simulation?.quantitePrevue ?? simulation?.quantite ?? 100

  const scenarios: any[] = Array.isArray(scenariosData) ? scenariosData : (scenariosData as any)?.scenarios ?? []
  const senResult  = sensitivityMutation.data ? (sensitivityMutation.data.data as any) : null
  const targResult = targetMutation.data ? (targetMutation.data.data as any) : null

  const localSensitivity = useMemo(() => {
    const newPrice = basePrice * (1 + priceDeltaPct / 100)
    const newCost  = baseVariableCost * (1 + costDeltaPct / 100)
    const netProfit = (newPrice - newCost) * baseVolume - fixedCosts
    return { newPrice, newCost, netProfit }
  }, [basePrice, baseVariableCost, baseVolume, fixedCosts, priceDeltaPct, costDeltaPct])

  const localTarget = useMemo(() => {
    const marginPerUnit = basePrice - baseVariableCost
    if (marginPerUnit <= 0) return null
    return Math.ceil((fixedCosts + targetProfit) / marginPerUnit)
  }, [basePrice, baseVariableCost, fixedCosts, targetProfit])

  if (!isPro) return <UpgradePrompt feature="Analyse avancée" description="Effectuez des analyses de sensibilité, simulez des scénarios de prix et de coûts, et modélisez des remises sur vos modèles de rentabilité." />

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', fontFamily: 'var(--font-sans)' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: '50%', border: '3px solid #e9edf5', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    )
  }
  if (!sim) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', fontFamily: 'var(--font-sans)' }}>
        <p style={{ fontSize: '14px', color: '#94a3b8' }}>Simulation introuvable.</p>
      </div>
    )
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .aa-tab:hover { background: #f1f5f9; }
        .aa-tab-active { color: var(--color-primary) !important; border-bottom-color: var(--color-primary) !important; }
        .st-input:focus { border-color: var(--color-primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 10%, transparent); }
        input[type=range] { accent-color: var(--color-primary); }
      `}</style>

      {/* Header */}
      <div style={{ padding: 'clamp(14px,3vw,20px) clamp(12px,3vw,24px) 0', display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '0' }}>
        <button onClick={() => navigate(`/profitability/simulations/${id}`)}
          style={{ width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', flexShrink: 0 }}>
          <ArrowLeft size={16} weight="bold" />
        </button>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,18px)', fontWeight: 800, color: '#1e293b' }}>Analyse avancée</h1>
            <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
          </div>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>{simulation.nom}</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ padding: '0 clamp(12px,3vw,24px)', borderBottom: '1px solid #e9edf5', marginTop: '16px', overflowX: 'auto' }}>
        <div style={{ display: 'flex', gap: '0' }}>
          {TABS.map(({ id: tabId, label, Icon }) => (
            <button key={tabId} className={`aa-tab${activeTab === tabId ? ' aa-tab-active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '12px 16px', border: 'none', borderBottom: `2px solid ${activeTab === tabId ? 'var(--color-primary)' : 'transparent'}`, background: 'transparent', fontSize: '13px', fontWeight: 600, color: activeTab === tabId ? 'var(--color-primary)' : '#64748b', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.15s' }}>
              <Icon size={14} weight="bold" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1100px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>

        {/* ── SCÉNARIOS ── */}
        {activeTab === 'scenarios' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={card}>
              <p style={sectionLabel}>Comparaison de scénarios</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: '14px' }}>
                {scenarios.length > 0 ? (
                  scenarios.map((s: any, i: number) => {
                    const isPessimiste = i === 0
                    const isOptimiste  = i === scenarios.length - 1
                    const isBase       = !isPessimiste && !isOptimiste
                    const profit: number = s.resultatNet ?? s.profit ?? 0
                    const badge = s.variationPct != null ? `${s.variationPct > 0 ? '+' : ''}${s.variationPct}% vol.` : (isBase ? 'Base' : '')
                    const badgeCls = isPessimiste
                      ? { bg: '#fee2e2', color: '#dc2626' }
                      : isOptimiste ? { bg: '#dcfce7', color: '#15803d' }
                      : { bg: 'color-mix(in srgb, var(--color-primary) 15%, transparent)', color: 'var(--color-primary)' }
                    return (
                      <ScenarioCard key={i}
                        label={s.label ?? (isPessimiste ? 'Pessimiste' : isOptimiste ? 'Optimiste' : 'Réaliste')}
                        badge={badge} badgeCls={badgeCls} profit={profit} isBase={isBase} />
                    )
                  })
                ) : (
                  [
                    { label: 'Pessimiste', pct: -20, badgeCls: { bg: '#fee2e2', color: '#dc2626' } },
                    { label: 'Réaliste',   pct:   0, badgeCls: { bg: '#dbeafe', color: 'var(--color-primary)' }, isBase: true },
                    { label: 'Optimiste',  pct: +25, badgeCls: { bg: '#dcfce7', color: '#15803d' } },
                  ].map((sc) => {
                    const vol = Math.round(baseVolume * (1 + sc.pct / 100))
                    const profit = (basePrice - baseVariableCost) * vol - fixedCosts
                    return (
                      <ScenarioCard key={sc.label}
                        label={sc.label}
                        badge={sc.pct === 0 ? 'Base' : `${sc.pct > 0 ? '+' : ''}${sc.pct}% vol.`}
                        badgeCls={sc.badgeCls}
                        volume={vol} price={basePrice}
                        profit={profit}
                        isBase={sc.isBase} />
                    )
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── SENSIBILITÉ ── */}
        {activeTab === 'sensitivity' && (
          <div style={card}>
            <p style={sectionLabel}>Sensibilité aux variations de prix et de coût</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '24px', marginBottom: '24px' }}>
              <div>
                <label style={labelCls}>
                  <span>Variation prix de vente</span>
                  <span style={{ float: 'right', color: priceDeltaPct >= 0 ? '#15803d' : '#dc2626', fontWeight: 700 }}>
                    {priceDeltaPct > 0 ? '+' : ''}{priceDeltaPct} %
                  </span>
                </label>
                <input type="range" min={-20} max={20} value={priceDeltaPct}
                  onChange={(e) => setPriceDeltaPct(Number(e.target.value))}
                  style={{ width: '100%', marginTop: '8px' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>
                  <span>-20%</span><span>+20%</span>
                </div>
              </div>
              <div>
                <label style={labelCls}>
                  <span>Variation coût d'achat</span>
                  <span style={{ float: 'right', color: costDeltaPct <= 0 ? '#15803d' : '#dc2626', fontWeight: 700 }}>
                    {costDeltaPct > 0 ? '+' : ''}{costDeltaPct} %
                  </span>
                </label>
                <input type="range" min={-20} max={20} value={costDeltaPct}
                  onChange={(e) => setCostDeltaPct(Number(e.target.value))}
                  style={{ width: '100%', marginTop: '8px' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>
                  <span>-20%</span><span>+20%</span>
                </div>
              </div>
            </div>

            {/* Résultat visuel */}
            <div style={{ padding: '20px', borderRadius: '14px', background: localSensitivity.netProfit >= 0 ? '#f0fdf4' : '#fff5f5', border: `1px solid ${localSensitivity.netProfit >= 0 ? '#bbf7d0' : '#fca5a5'}`, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
              <div>
                <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Résultat net mensuel estimé</p>
                <p style={{ margin: 0, fontSize: '28px', fontWeight: 900, color: profitColor(localSensitivity.netProfit) }}>
                  {fmtFCFA(localSensitivity.netProfit)}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ margin: '0 0 4px', fontSize: '12px', color: '#64748b' }}>Prix simulé : <strong>{fmtFCFA(localSensitivity.newPrice)}</strong></p>
                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>Coût simulé : <strong>{fmtFCFA(localSensitivity.newCost)}</strong></p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button onClick={() => sensitivityMutation.mutate({ priceDeltaPct, costDeltaPct })}
                disabled={sensitivityMutation.isPending}
                style={{ ...btnPrimary, opacity: sensitivityMutation.isPending ? 0.7 : 1 }}>
                {sensitivityMutation.isPending ? 'Calcul…' : 'Analyser via serveur'}
              </button>
              {senResult && (
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Résultat serveur : <strong style={{ color: profitColor(senResult.netProfit ?? senResult.resultat ?? 0) }}>{fmtFCFA(senResult.netProfit ?? senResult.resultat ?? 0)}</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* ── REMISES ── */}
        {activeTab === 'discounts' && (
          <div style={card}>
            <p style={sectionLabel}>Impact des remises commerciales</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: '14px', marginBottom: '24px' }}>
              {[5, 10, 15, 20].map((pct) => {
                const discountedPrice = basePrice * (1 - pct / 100)
                const fullCost = baseVariableCost + fixedCosts / baseVolume
                const margin = discountedPrice > 0 ? ((discountedPrice - fullCost) / discountedPrice) * 100 : 0
                const isLoss = margin <= 0
                const isWeak = !isLoss && margin < 8
                const bg = isLoss ? '#fee2e2' : isWeak ? '#fef9c3' : '#f0fdf4'
                const col = isLoss ? '#dc2626' : isWeak ? '#b45309' : '#15803d'
                return (
                  <div key={pct} style={{ padding: '18px', borderRadius: '14px', background: bg, border: `1px solid ${col}33`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: '#1e293b' }}>−{pct} %</span>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: col }}>{fmtFCFA(discountedPrice)}</span>
                    </div>
                    <div>
                      <p style={{ margin: '0 0 2px', fontSize: '11px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Marge résultante</p>
                      <p style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: col }}>
                        {margin.toFixed(1)} %{isLoss ? ' — Perte' : ''}
                      </p>
                    </div>
                    <button onClick={() => discountMutation.mutate(pct)} disabled={discountMutation.isPending}
                      style={{ fontSize: '11px', color: col, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontWeight: 600, opacity: discountMutation.isPending ? 0.5 : 0.8, padding: 0 }}>
                      Analyser via serveur →
                    </button>
                  </div>
                )
              })}
            </div>

            <div style={{ padding: '16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e9edf5' }}>
              <p style={{ margin: '0 0 8px', fontSize: '12px', fontWeight: 700, color: '#64748b' }}>Note : prix de base</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: '12px' }}>
                <MetricTile label="Prix de vente" value={fmtFCFA(basePrice)} />
                <MetricTile label="Coût variable" value={fmtFCFA(baseVariableCost)} />
                <MetricTile label="Charges fixes" value={fmtFCFA(fixedCosts)} />
                <MetricTile label="Volume / mois" value={`${baseVolume} u.`} />
              </div>
            </div>
          </div>
        )}

        {/* ── OBJECTIF PROFIT ── */}
        {activeTab === 'target' && (
          <div style={card}>
            <p style={sectionLabel}>Objectif de profit mensuel</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '24px', marginBottom: '24px' }}>
              <div>
                <label style={labelCls}>Profit net mensuel visé (FCFA)</label>
                <input className="st-input" type="number" step={50000} min={0} value={targetProfit}
                  onChange={(e) => setTargetProfit(Number(e.target.value))}
                  style={{ ...inputCls, width: '100%', boxSizing: 'border-box', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, fontSize: '16px' }} />
                <p style={{ margin: '6px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                  Marge / unité actuelle : {fmtFCFA(basePrice - baseVariableCost)}
                </p>
              </div>

              <div style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: '12px' }}>
                <div style={{ padding: '20px', borderRadius: '14px', background: 'color-mix(in srgb, var(--color-primary) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <Target size={18} weight="fill" color="var(--color-primary)" />
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>Objectif visé</p>
                  </div>
                  <p style={{ margin: '0 0 16px', fontSize: '28px', fontWeight: 900, color: 'var(--color-primary)' }}>{fmtFCFA(targetProfit)}<span style={{ fontSize: '14px', fontWeight: 600, color: '#94a3b8', marginLeft: '4px' }}>/mois</span></p>

                  <div style={{ borderTop: '1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)', paddingTop: '14px' }}>
                    <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Volume requis (calcul local)</p>
                    <p style={{ margin: 0, fontSize: '24px', fontWeight: 900, color: localTarget !== null ? '#1e293b' : '#dc2626' }}>
                      {localTarget !== null ? `${localTarget} unités / mois` : 'Non atteignable — marge négative'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button onClick={() => targetMutation.mutate(targetProfit)} disabled={targetMutation.isPending}
                style={{ ...btnPrimary, opacity: targetMutation.isPending ? 0.7 : 1 }}>
                {targetMutation.isPending ? 'Calcul…' : 'Calculer via serveur'}
              </button>
              {targResult && (
                <span style={{ fontSize: '13px', color: '#64748b' }}>
                  Volume requis (serveur) : <strong style={{ color: '#1e293b' }}>{targResult.volumeRequis ?? targResult.volume ?? '—'} unités</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {/* ── PRÉVISIONNEL VS RÉEL ── */}
        {activeTab === 'realvsprev' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {pvRLoading && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '56px', gap: '12px', color: '#94a3b8', fontSize: '13px' }}>
                <div style={{ width: '28px', height: '28px', borderRadius: '50%', border: '3px solid #e9edf5', borderTopColor: 'var(--color-primary)', animation: 'spin 0.8s linear infinite' }} />
                Chargement…
              </div>
            )}
            {pvRError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '12px', padding: '16px 20px', fontSize: '13px', color: '#dc2626' }}>
                {(pvRError as any)?.response?.data?.error ?? 'Impossible de charger la comparaison. Vérifiez que cette simulation est liée à un produit du catalogue.'}
              </div>
            )}
            {pvRData && !pvRLoading && (() => {
              const pvr = pvRData as any
              const kpis = [
                {
                  label: 'Quantité vendue',
                  prevu: pvr.quantite?.prevue,
                  reel: pvr.quantite?.reelle,
                  ecartPct: pvr.quantite?.ecartPct,
                  unit: 'unités',
                  fmt: (v: number) => `${Math.round(v)}`,
                },
                {
                  label: "Chiffre d'affaires",
                  prevu: pvr.ca?.prevu,
                  reel: pvr.ca?.reel,
                  ecartPct: pvr.ca?.ecartPct,
                  unit: 'FCFA',
                  fmt: fmtFCFA,
                },
                {
                  label: 'Bénéfice net estimé',
                  prevu: pvr.benefice?.prevu,
                  reel: pvr.benefice?.reelApprox,
                  ecartPct: pvr.benefice?.ecartPct,
                  unit: 'FCFA',
                  fmt: fmtFCFA,
                },
              ]
              return (
                <>
                  {pvr.depuis && (
                    <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
                      Période analysée : depuis le {new Date(pvr.depuis).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
                    </p>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '16px' }}>
                    {kpis.map((kpi) => {
                      const ecart = kpi.ecartPct ?? 0
                      const positif = ecart >= 0
                      const ecartColor = ecart === 0 ? '#94a3b8' : positif ? '#16a34a' : '#dc2626'
                      return (
                        <div key={kpi.label} style={{ ...card, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                          <p style={sectionLabel}>{kpi.label}</p>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prévu</span>
                              <span style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b', fontFamily: 'monospace' }}>{kpi.prevu !== undefined ? kpi.fmt(kpi.prevu) : '—'}</span>
                            </div>
                            <div style={{ height: '1px', background: '#f1f5f9' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Réel</span>
                              <span style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b', fontFamily: 'monospace' }}>{kpi.reel !== undefined ? kpi.fmt(kpi.reel) : '—'}</span>
                            </div>
                          </div>
                          <div style={{ padding: '10px 14px', borderRadius: '10px', background: positif ? '#dcfce7' : ecart === 0 ? '#f1f5f9' : '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: ecartColor, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Écart</span>
                            <span style={{ fontSize: '17px', fontWeight: 900, color: ecartColor }}>
                              {ecart > 0 ? '+' : ''}{ecart.toFixed(1)} %
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div style={{ ...card, fontSize: '12px', color: '#64748b', lineHeight: 1.6 }}>
                    <strong style={{ color: '#475569' }}>Note méthodologique :</strong> Le bénéfice réel est une approximation — Naatalix calcule{' '}
                    CA réel − coûts variables estimés − charges fixes de la simulation. Les charges d'exploitation réelles (loyers, salaires…){' '}
                    ne sont pas tracées dans le système.
                  </div>
                </>
              )
            })()}
          </div>
        )}

      </div>
    </div>
  )
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p style={{ margin: '0 0 3px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{value}</p>
    </div>
  )
}
