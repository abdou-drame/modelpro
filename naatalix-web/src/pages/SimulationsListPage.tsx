import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import UpgradePrompt from '@/components/UpgradePrompt'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import type { Simulation } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import {
  Plus, ArrowRight, Archive, ArrowCounterClockwise,
  Copy, Pencil, TrendUp, Scales,
} from '@phosphor-icons/react'

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

// ── Shared styles ─────────────────────────────────────────────────────────────
const card: React.CSSProperties = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }
const btnPrimary: React.CSSProperties = { padding: '9px 18px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }
const btnOutline: React.CSSProperties = { padding: '7px 14px', borderRadius: '9px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }

function marginStyle(m: number | null): { bg: string; color: string; label: string } {
  if (m === null) return { bg: '#f1f5f9', color: '#94a3b8', label: '—' }
  if (m <= 0) return { bg: '#fee2e2', color: '#dc2626', label: 'Déficitaire' }
  if (m < 15) return { bg: '#fef9c3', color: '#b45309', label: 'Marge faible' }
  return { bg: '#dcfce7', color: '#15803d', label: 'Rentable' }
}

// ── SimCard ───────────────────────────────────────────────────────────────────
function SimCard({ sim, onEdit, onAnalysis, onDuplicate, onArchive, busy }: {
  sim: Simulation; onEdit: () => void; onAnalysis: () => void
  onDuplicate: () => void; onArchive: () => void; busy: boolean
}) {
  const totalCosts = ((sim as any).couts ?? (sim as any).costs ?? []).reduce(
    (s: number, c: any) => s + (c.montant ?? 0), 0,
  )
  const prixVente = sim.prixEnvisage ?? sim.prixVente ?? 0
  const quantite = sim.quantitePrevue ?? sim.quantite ?? 0
  const unitProfit = totalCosts && quantite ? prixVente - totalCosts / quantite : null
  const margin = unitProfit !== null && prixVente > 0 ? (unitProfit / prixVente) * 100 : null
  const ms = marginStyle(margin)

  return (
    <article className="sim-card"
      style={{ ...card, display: 'flex', flexDirection: 'column', gap: '14px', transition: 'all 0.15s' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
        <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b', flex: 1, lineHeight: 1.4 }}>{sim.nom}</h3>
        <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: ms.bg, color: ms.color, flexShrink: 0 }}>
          {margin !== null ? `${margin.toFixed(1)} %` : ms.label}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '12px' }}>
        {[
          { label: 'Prix envisagé', value: fmtFCFA(prixVente) },
          { label: 'Volume prévu', value: `${quantite} unités` },
          { label: 'Statut marge', value: ms.label, color: ms.color },
        ].map(({ label, value, color }) => (
          <div key={label}>
            <p style={{ margin: '0 0 3px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: color ?? '#1e293b' }}>{value}</p>
          </div>
        ))}
      </div>

      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>Créée le {fmtDate(sim.createdAt)}</p>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '12px', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
        <button onClick={onAnalysis} style={{ ...btnPrimary, fontSize: '12px', padding: '8px 14px' }}>
          Analyse <ArrowRight size={12} weight="bold" />
        </button>
        <button onClick={onEdit} style={btnOutline}>
          <Pencil size={13} weight="bold" /> Modifier
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '4px' }}>
          <button onClick={onDuplicate} disabled={busy}
            title="Dupliquer"
            style={{ ...btnOutline, padding: '7px 10px', border: 'none', background: 'transparent', color: '#94a3b8', opacity: busy ? 0.5 : 1 }}>
            <Copy size={14} weight="bold" />
          </button>
          <button onClick={onArchive} disabled={busy}
            title="Archiver"
            style={{ ...btnOutline, padding: '7px 10px', border: 'none', background: 'transparent', color: '#94a3b8', opacity: busy ? 0.5 : 1 }}>
            <Archive size={14} weight="bold" />
          </button>
        </div>
      </div>
    </article>
  )
}

// ── Comparison view ───────────────────────────────────────────────────────────
const COMPARE_METRICS: { key: string; label: string; fmt?: (v: any) => string; higherIsBetter?: boolean }[] = [
  { key: 'prixEnvisage',          label: 'Prix envisagé',           fmt: (v) => v != null ? fmtFCFA(v) : '—' },
  { key: 'tauxMarge',             label: 'Taux de marge',           fmt: (v) => v != null ? `${Number(v).toFixed(1)} %` : '—', higherIsBetter: true },
  { key: 'coutVariableUnitaire',  label: 'Coût variable unitaire',  fmt: (v) => v != null ? fmtFCFA(v) : '—', higherIsBetter: false },
  { key: 'chargesFixesTotales',   label: 'Charges fixes totales',   fmt: (v) => v != null ? fmtFCFA(v) : '—', higherIsBetter: false },
  { key: 'seuilRentabiliteCA',    label: 'Seuil de rentabilité (CA)', fmt: (v) => v != null ? fmtFCFA(v) : '—', higherIsBetter: false },
  { key: 'seuilRentabiliteVolume',label: 'Seuil de rentabilité (vol.)', fmt: (v) => v != null ? `${Number(v).toFixed(0)} unités` : '—', higherIsBetter: false },
  { key: 'roiPct',                label: 'ROI',                     fmt: (v) => v != null ? `${Number(v).toFixed(1)} %` : '—', higherIsBetter: true },
  { key: 'prixPlancher',          label: 'Prix plancher',           fmt: (v) => v != null ? fmtFCFA(v) : '—', higherIsBetter: false },
  { key: 'quantitePrevue',        label: 'Quantité prévue',         fmt: (v) => v != null ? `${v} unités` : '—' },
]

function ComparePanel({ ids, onClose }: { ids: number[]; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['compare-sims', ids.join(',')],
    queryFn: () => profitabilityApi.compareSimulations(ids).then((r) => r.data),
  })
  const sims: Simulation[] = Array.isArray(data) ? data : []

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 60, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0 0 0 0' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div style={{ background: '#fff', borderRadius: '20px 20px 0 0', width: '100%', maxWidth: '900px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 -4px 32px rgba(0,0,0,0.15)' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid #e9edf5', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Scales size={18} weight="fill" color="var(--color-primary)" />
            <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Comparaison de simulations</span>
          </div>
          <button onClick={onClose} style={{ width: '28px', height: '28px', borderRadius: '8px', border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        {/* Content */}
        <div style={{ overflowY: 'auto', padding: '20px 24px' }}>
          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>Chargement…</div>
          ) : sims.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>Aucune donnée</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e9edf5' }}>
                    <th style={{ textAlign: 'left', padding: '10px 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', minWidth: '170px' }}>Métrique</th>
                    {sims.map((s) => (
                      <th key={s.id} style={{ textAlign: 'right', padding: '10px 14px', fontSize: '12px', fontWeight: 700, color: '#1e293b', minWidth: '130px', maxWidth: '180px' }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.nom}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_METRICS.map(({ key, label, fmt, higherIsBetter }) => {
                    const values = sims.map((s) => (s as any)[key])
                    const nums = values.filter((v) => v != null && typeof v === 'number') as number[]
                    const best = nums.length > 0 ? (higherIsBetter === false ? Math.min(...nums) : higherIsBetter === true ? Math.max(...nums) : null) : null
                    return (
                      <tr key={key} style={{ borderBottom: '1px solid #f8fafc' }}>
                        <td style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</td>
                        {sims.map((s) => {
                          const v = (s as any)[key]
                          const isBest = best != null && v === best && nums.length > 1
                          return (
                            <td key={s.id} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: isBest ? (higherIsBetter !== false ? '#16a34a' : '#dc2626') : '#1e293b', background: isBest ? (higherIsBetter !== false ? '#f0fdf4' : '#fef2f2') : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
                              {fmt ? fmt(v) : v ?? '—'}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p style={{ margin: '12px 0 0', fontSize: '11px', color: '#94a3b8' }}>
                Surbrillance verte = meilleur · rouge = moins bon pour les métriques orientées
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SimulationsListPage() {
  const navigate = useNavigate()
  const { isPro } = usePermissions()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'actives' | 'archives'>('actives')
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [showCompare, setShowCompare] = useState(false)

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else if (next.size < 4) next.add(id)
      return next
    })
  }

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
  const actives  = sims.filter((s) => !s.archive)
  const archived = sims.filter((s) => s.archive)
  const busy = archiveMutation.isPending || restoreMutation.isPending || duplicateMutation.isPending

  if (!isPro) return <UpgradePrompt feature="Simulations de rentabilité" description="Créez des simulations de scénarios (optimiste, réaliste, pessimiste), analysez la sensibilité de vos marges et fixez vos objectifs de profit." />

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .sim-card:hover { border-color: var(--color-primary) !important; box-shadow: 0 4px 16px rgba(13,148,136,.08); transform: translateY(-2px); }
        .sim-tab:hover { background: #e9edf5; }
        .sim-tab-active { background: #fff !important; color: var(--color-primary) !important; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
      `}</style>

      {/* Header */}
      <div style={{ padding: 'clamp(14px,3vw,20px) clamp(12px,3vw,24px) 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <TrendUp size={22} weight="fill" color="var(--color-primary)" />
            <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Simulations de rentabilité</h1>
            <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
            {actives.length} simulation{actives.length > 1 ? 's' : ''} active{actives.length > 1 ? 's' : ''}
            {archived.length > 0 && ` · ${archived.length} archivée${archived.length > 1 ? 's' : ''}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {selectedIds.size >= 2 && (
            <button onClick={() => setShowCompare(true)}
              style={{ ...btnOutline, background: 'var(--color-primary-muted)', color: 'var(--color-primary)', borderColor: 'var(--color-primary)' }}>
              <Scales size={14} weight="bold" /> Comparer ({selectedIds.size})
            </button>
          )}
          {selectedIds.size > 0 && (
            <button onClick={() => setSelectedIds(new Set())} style={btnOutline}>
              Désélectionner tout
            </button>
          )}
          <button onClick={() => navigate('/profitability/simulations/new')} style={btnPrimary}>
            <Plus size={15} weight="bold" /> Nouvelle simulation
          </button>
        </div>
      </div>

      <div style={{ padding: '0 clamp(12px,3vw,24px) clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {/* Tabs actives / archives */}
        {archived.length > 0 && (
          <div style={{ display: 'flex', gap: '4px', background: '#f1f5f9', borderRadius: '10px', padding: '4px', width: 'fit-content' }}>
            {(['actives', 'archives'] as const).map((t) => (
              <button key={t} className={`sim-tab${tab === t ? ' sim-tab-active' : ''}`}
                onClick={() => setTab(t)}
                style={{ padding: '6px 14px', borderRadius: '7px', border: 'none', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer', background: 'transparent', transition: 'all 0.15s' }}>
                {t === 'actives' ? `Actives (${actives.length})` : `Archivées (${archived.length})`}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '16px' }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ height: '180px', borderRadius: '16px', background: 'linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', border: '1px solid #e9edf5' }} />
            ))}
            <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
          </div>
        ) : tab === 'actives' && actives.length === 0 ? (
          <div style={{ ...card, padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendUp size={32} color="#94a3b8" />
            </div>
            <div>
              <p style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Aucune simulation</p>
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', maxWidth: '360px' }}>
                Créez votre première simulation pour calculer la rentabilité d'un produit ou d'une activité.
              </p>
            </div>
            <button onClick={() => navigate('/profitability/simulations/new')} style={btnPrimary}>
              <Plus size={15} weight="bold" /> Nouvelle simulation
            </button>
          </div>
        ) : tab === 'actives' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '16px' }}>
            {actives.map((sim) => (
              <div key={sim.id} style={{ position: 'relative' }}>
                <label style={{ position: 'absolute', top: '12px', left: '12px', zIndex: 2, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                  title={selectedIds.size >= 4 && !selectedIds.has(sim.id) ? 'Maximum 4 simulations' : ''}>
                  <input type="checkbox" checked={selectedIds.has(sim.id)} onChange={() => toggleSelect(sim.id)}
                    disabled={selectedIds.size >= 4 && !selectedIds.has(sim.id)}
                    style={{ width: '15px', height: '15px', accentColor: 'var(--color-primary)', cursor: 'pointer' }} />
                </label>
                <SimCard sim={sim} busy={busy}
                  onEdit={() => navigate(`/profitability/simulations/${sim.id}`)}
                  onAnalysis={() => navigate(`/profitability/simulations/${sim.id}/analysis`)}
                  onDuplicate={() => duplicateMutation.mutate(sim.id)}
                  onArchive={() => { if (confirm(`Archiver « ${sim.nom} » ?`)) archiveMutation.mutate(sim.id) }}
                />
              </div>
            ))}
          </div>
        ) : (
          /* Archives */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {archived.map((sim) => (
              <div key={sim.id} style={{ ...card, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', opacity: 0.7 }}>
                <div>
                  <p style={{ margin: '0 0 2px', fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>{sim.nom}</p>
                  <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Archivée le {fmtDate(sim.createdAt)}</p>
                </div>
                <button onClick={() => restoreMutation.mutate(sim.id)} disabled={restoreMutation.isPending}
                  style={{ ...btnOutline, flexShrink: 0 }}>
                  <ArrowCounterClockwise size={13} weight="bold" /> Restaurer
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Hint sélection */}
        {tab === 'actives' && actives.length >= 2 && selectedIds.size === 0 && (
          <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', textAlign: 'center' }}>
            Cochez 2 à 4 simulations pour les comparer côte à côte
          </p>
        )}
      </div>

      {/* Compare panel */}
      {showCompare && selectedIds.size >= 2 && (
        <ComparePanel ids={Array.from(selectedIds)} onClose={() => setShowCompare(false)} />
      )}
    </div>
  )
}
