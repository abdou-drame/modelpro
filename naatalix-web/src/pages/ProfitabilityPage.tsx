import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import UpgradePrompt from '@/components/UpgradePrompt'
import { useQuery } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import type { FinancialHealthScore, FinancialHealthDetail } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import {
  ChartBar, TrendUp, TrendDown, Warning, ShieldCheck,
  ClockCounterClockwise, ArrowRight,
} from '@phosphor-icons/react'

// ── Helpers ──────────────────────────────────────────────────────────────────
type Periode = 'mois' | 'trimestre' | 'annee'

const SCORE_DIMENSIONS = [
  { dim: 'Rentabilité et marges',                label: 'Rentabilité',    icon: TrendUp },
  { dim: 'Liquidité et trésorerie',              label: 'Liquidité',      icon: ChartBar },
  { dim: 'Créances clients',                     label: 'Créances',       icon: TrendDown },
  { dim: "Performance du chiffre d'affaires",    label: 'Performance CA', icon: TrendUp },
  { dim: 'Gestion des stocks',                   label: 'Stocks',         icon: ChartBar },
  { dim: 'Dettes et fournisseurs',               label: 'Dettes',         icon: Warning },
] as const

function getDimNote(details: FinancialHealthDetail[], dim: string): number {
  return Math.round(details.find((d) => d.dimension === dim)?.note ?? 0)
}

function scoreColor(v: number) {
  if (v >= 85) return '#0d9488'
  if (v >= 70) return '#15803d'
  if (v >= 40) return '#b45309'
  return '#dc2626'
}
function scoreBg(v: number) {
  if (v >= 70) return { bg: '#dcfce7', color: '#15803d' }
  if (v >= 40) return { bg: '#fef9c3', color: '#b45309' }
  return { bg: '#fee2e2', color: '#dc2626' }
}
function appreciationStyle(label: string): { bg: string; color: string } {
  if (label.startsWith('Excellente')) return { bg: '#dcfce7', color: '#15803d' }
  if (label.startsWith('Bonne'))      return { bg: '#dcfce7', color: '#15803d' }
  if (label.startsWith('Situation financière satisfaisante')) return { bg: '#dbeafe', color: '#1d4ed8' }
  if (label.startsWith('Situation financière fragile'))      return { bg: '#fef9c3', color: '#b45309' }
  return { bg: '#fee2e2', color: '#dc2626' }
}

// ── Circular gauge ────────────────────────────────────────────────────────────
function CircularGauge({ score }: { score: number | null | undefined }) {
  const r = 52
  const c = 2 * Math.PI * r
  const pct = Math.min(100, Math.max(0, Number(score) || 0))
  const offset = c * (1 - pct / 100)
  const col = scoreColor(pct)
  return (
    <div style={{ position: 'relative', width: '144px', height: '144px', flexShrink: 0 }}>
      <svg width="144" height="144" viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }} aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e9edf5" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={col} strokeWidth="10"
          strokeLinecap="round" strokeDasharray={String(c)} strokeDashoffset={String(offset)}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: '36px', fontWeight: 900, color: col, lineHeight: 1, fontFamily: 'monospace' }}>{Math.round(pct)}</span>
        <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>/100</span>
      </div>
    </div>
  )
}

// ── Score bar ─────────────────────────────────────────────────────────────────
function ScoreBar({ value }: { value: number | null | undefined }) {
  const pct = Math.min(100, Math.max(0, Math.round(Number(value) || 0)))
  const col = scoreColor(pct)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <div style={{ flex: 1, height: '8px', borderRadius: '100px', background: '#e9edf5', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: '100px', background: col, transition: 'width 0.5s ease' }} />
      </div>
      <span style={{ fontSize: '12px', fontWeight: 700, color: col, minWidth: '44px', textAlign: 'right', fontFamily: 'monospace' }}>{pct}/100</span>
    </div>
  )
}

// ── Shared styles ─────────────────────────────────────────────────────────────
const card: React.CSSProperties = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }
const kpiCard: React.CSSProperties = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', display: 'flex', flexDirection: 'column', gap: '6px' }
const sectionLabel: React.CSSProperties = { margin: '0 0 16px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }

const btnOutline: React.CSSProperties = { padding: '9px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ProfitabilityPage() {
  const { isPro } = usePermissions()
  const navigate = useNavigate()
  const [periode, setPeriode] = useState<Periode>('mois')

  if (!isPro) return <UpgradePrompt feature="Santé financière" description="Calculez votre score de santé financière, analysez vos indicateurs clés et suivez l'évolution de votre performance sur plusieurs périodes." />

  const { data: scoreData, isLoading } = useQuery({
    queryKey: ['profitability-score', periode],
    queryFn: () => profitabilityApi.getScore(periode).then((r) => r.data as FinancialHealthScore),
  })

  const { data: histData } = useQuery({
    queryKey: ['profitability-history'],
    queryFn: () => profitabilityApi.getScoreHistory().then((r) => r.data),
  })

  type HistEntry = { mois: string; score: number; details: FinancialHealthDetail[] }
  const history: HistEntry[] = Array.isArray(histData) ? histData : ((histData as any)?.data ?? [])

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .pf-tab:hover { background: #e9edf5; }
        .pf-tab-active { background: #fff !important; color: var(--color-primary) !important; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
        .pf-dim-card:hover { border-color: var(--color-primary) !important; transform: translateY(-1px); }
        .pf-hist-row:hover { background: #f8fafc; }
        @media(max-width:640px) { .pf-kpi-grid { grid-template-columns: repeat(2,1fr) !important; } }
        @media(max-width:480px) { .pf-kpi-grid { grid-template-columns: 1fr !important; } }
      `}</style>

      {/* Header */}
      <div style={{ padding: 'clamp(14px,3vw,20px) clamp(12px,3vw,24px) 0', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
              <ShieldCheck size={22} weight="fill" color="var(--color-primary)" />
              <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Santé financière</h1>
              <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Score ATAABA calculé à partir de vos données ERP & Stock</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* Période toggle */}
            <div style={{ display: 'flex', gap: '4px', background: '#f1f5f9', borderRadius: '10px', padding: '4px' }}>
              {(['mois', 'trimestre', 'annee'] as const).map((p) => (
                <button key={p} className={`pf-tab${periode === p ? ' pf-tab-active' : ''}`}
                  onClick={() => setPeriode(p)}
                  style={{ padding: '6px 12px', borderRadius: '7px', border: 'none', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', background: 'transparent', transition: 'all 0.15s' }}>
                  {p === 'mois' ? 'Ce mois' : p === 'trimestre' ? 'Trimestre' : 'Année'}
                </button>
              ))}
            </div>
            <button onClick={() => navigate('/profitability/simulations')}
              style={{ ...btnOutline, display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '12px' }}>
              Simulations <ArrowRight size={13} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      <div style={{ padding: '0 clamp(12px,3vw,24px) clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {isLoading ? (
          /* Skeleton */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {[80, 200, 280].map((h) => (
              <div key={h} style={{ height: `${h}px`, borderRadius: '16px', background: 'linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', border: '1px solid #e9edf5' }} />
            ))}
            <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
          </div>
        ) : !scoreData ? (
          /* Empty state */
          <div style={{ ...card, padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={32} color="#94a3b8" />
            </div>
            <div>
              <p style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Données insuffisantes</p>
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', maxWidth: '360px' }}>
                Enregistrez des transactions (factures, achats) pour que le score de santé soit calculé automatiquement.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* ── Hero : score global ── */}
            {(() => {
              const app = appreciationStyle(scoreData.label ?? '')
              return (
                <div style={{ ...card, background: app.bg, border: `1px solid ${app.color}22`, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '24px', padding: '24px' }}>
                  <CircularGauge score={scoreData.score} />
                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <p style={{ margin: '0 0 6px', fontSize: '11px', fontWeight: 700, color: app.color, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                      Score global — ce mois
                    </p>
                    <p style={{ margin: '0 0 12px', fontSize: '20px', fontWeight: 900, color: '#1e293b' }}>
                      {scoreData.label}
                    </p>
                    <span style={{ display: 'inline-block', padding: '5px 16px', borderRadius: '100px', fontSize: '12px', fontWeight: 700, background: app.color, color: '#fff' }}>
                      {scoreData.score}/100
                    </span>
                  </div>
                </div>
              )
            })()}

            {/* ── KPI tiles ── */}
            {(() => {
              const tiles = [
                { label: 'Rentabilité',    value: getDimNote(scoreData.details, 'Rentabilité et marges'),             Icon: TrendUp },
                { label: 'Liquidité',      value: getDimNote(scoreData.details, 'Liquidité et trésorerie'),            Icon: ChartBar },
                { label: 'Créances',       value: getDimNote(scoreData.details, 'Créances clients'),                   Icon: TrendDown },
                { label: 'Performance CA', value: getDimNote(scoreData.details, "Performance du chiffre d'affaires"),  Icon: TrendUp },
              ]
              return (
                <div className="pf-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px' }}>
                  {tiles.map(({ label, value, Icon }) => {
                    const v = Math.round(value ?? 0)
                    const { bg, color } = scoreBg(v)
                    return (
                      <div key={label} style={kpiCard}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
                          <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Icon size={14} weight="bold" color={color} />
                          </div>
                        </div>
                        <span style={{ fontSize: '24px', fontWeight: 900, color, fontFamily: 'monospace' }}>{v}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>/100</span>
                      </div>
                    )
                  })}
                </div>
              )
            })()}

            {/* ── Dimensions ── */}
            <div style={card}>
              <p style={sectionLabel}>Détail par dimension</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '16px' }}>
                {SCORE_DIMENSIONS.map(({ dim, label, icon: Icon }) => {
                  const v = getDimNote(scoreData.details, dim)
                  const { bg, color } = scoreBg(v)
                  return (
                    <div key={dim} className="pf-dim-card"
                      style={{ padding: '14px 16px', borderRadius: '12px', border: '1px solid #e9edf5', background: v < 40 ? '#fff5f5' : '#fff', display: 'flex', flexDirection: 'column', gap: '10px', transition: 'all 0.15s' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Icon size={14} weight="bold" color={color} />
                          </div>
                          <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{label}</span>
                        </div>
                        <span style={{ fontSize: '13px', fontWeight: 800, color, fontFamily: 'monospace' }}>{v}</span>
                      </div>
                      <ScoreBar value={v} />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* ── Historique ── */}
            {history.length > 1 && (
              <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '16px 20px', borderBottom: '1px solid #e9edf5' }}>
                  <ClockCounterClockwise size={15} weight="bold" color="#94a3b8" />
                  <p style={{ ...sectionLabel, margin: 0 }}>Historique des scores</p>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '360px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                        {['Période', 'Score', 'Appréciation'].map((h) => (
                          <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h, i) => {
                        const lbl = h.score >= 80 ? 'Excellente situation financière'
                          : h.score >= 65 ? 'Situation financière satisfaisante'
                          : h.score >= 50 ? 'Situation financière fragile'
                          : 'Situation financière préoccupante'
                        const app = appreciationStyle(lbl)
                        const moisFmt = new Date(h.mois).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
                        return (
                          <tr key={i} className="pf-hist-row" style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.12s' }}>
                            <td style={{ padding: '11px 16px', fontSize: '12px', color: '#64748b', fontFamily: 'monospace' }}>{moisFmt}</td>
                            <td style={{ padding: '11px 16px' }}>
                              <span style={{ fontSize: '15px', fontWeight: 800, color: scoreColor(h.score), fontFamily: 'monospace' }}>{Math.round(h.score)}</span>
                              <span style={{ fontSize: '11px', color: '#94a3b8' }}>/100</span>
                            </td>
                            <td style={{ padding: '11px 16px' }}>
                              <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: app.bg, color: app.color }}>
                                {lbl}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
