import { useState, useMemo } from 'react'
import UpgradePrompt from '@/components/UpgradePrompt'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { pipelineStagesApi, opportunitiesApi, customersApi } from '@/lib/api'
import type { PipelineStage, Opportunity, CreateOpportunityPayload } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import { Plus, X, Funnel, CurrencyCircleDollar, ChartBar, TrendUp } from '@phosphor-icons/react'

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const EMPTY_FORM: CreateOpportunityPayload = {
  nom: '', customerId: 0, valeur: 0, probabilite: 20, stageId: 0,
}

function probStyle(p: number): { bg: string; color: string } {
  if (p >= 70) return { bg: '#dcfce7', color: '#15803d' }
  if (p >= 40) return { bg: '#fef9c3', color: '#b45309' }
  return { bg: '#fee2e2', color: '#dc2626' }
}

// ── Shared styles ─────────────────────────────────────────────────────────────
const inputCls: React.CSSProperties = { width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', color: '#334155', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }
const labelCls: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '5px' }
const btnPrimary: React.CSSProperties = { padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }
const btnOutline: React.CSSProperties = { padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }

// ── Main page ─────────────────────────────────────────────────────────────────
export default function PipelinePage() {
  const { isPro } = usePermissions()
  const qc = useQueryClient()

  const [draggedId, setDraggedId]     = useState<number | null>(null)
  const [dragOverStage, setDragOverStage] = useState<number | null>(null)
  const [showModal, setShowModal]     = useState(false)
  const [form, setForm]               = useState<CreateOpportunityPayload>(EMPTY_FORM)

  if (!isPro) return <UpgradePrompt feature="Pipeline commercial" description="Gérez vos opportunités commerciales, suivez votre tunnel de vente et pilotez votre performance commerciale en temps réel." />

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
  const totalPipeline = useMemo(
    () => opps.filter((o) => o.statut === 'ouverte').reduce((s, o) => s + o.valeur, 0),
    [opps],
  )
  const openCount = opps.filter((o) => o.statut === 'ouverte').length
  const wonCount  = opps.filter((o) => o.statut === 'gagnee').length
  const closedCount = opps.filter((o) => ['gagnee', 'perdue'].includes(o.statut ?? '')).length
  const convRate = closedCount > 0 ? Math.round((wonCount / closedCount) * 100) : 0

  const invalidate = () => qc.invalidateQueries({ queryKey: ['opportunities'] })

  const moveMutation = useMutation({
    mutationFn: ({ id, stageId }: { id: number; stageId: number }) => opportunitiesApi.moveStage(id, stageId),
    onSuccess: invalidate,
  })
  const createMutation = useMutation({
    mutationFn: (data: CreateOpportunityPayload) => opportunitiesApi.create(data),
    onSuccess: () => { invalidate(); setShowModal(false); setForm(EMPTY_FORM) },
  })

  function handleDrop(targetStageId: number) {
    if (!draggedId) return
    const opp = opps.find((o) => o.id === draggedId)
    if (opp && opp.stageId !== targetStageId) moveMutation.mutate({ id: draggedId, stageId: targetStageId })
    setDraggedId(null); setDragOverStage(null)
  }

  function openModal(stageId?: number) {
    setForm({ ...EMPTY_FORM, stageId: stageId ?? stages[0]?.id ?? 0 })
    setShowModal(true)
  }

  const oppsByStage = (stageId: number) => opps.filter((o) => o.stageId === stageId)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .pl-opp-card:hover { border-color: var(--color-primary) !important; box-shadow: 0 4px 12px rgba(13,148,136,.12); transform: translateY(-1px); }
        .pl-stage-col:hover .pl-add-btn { opacity: 1 !important; }
        .pl-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 16px; }
        .st-input:focus { border-color: var(--color-primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 10%, transparent); }
      `}</style>

      {/* Header */}
      <div style={{ padding: 'clamp(14px,3vw,20px) clamp(12px,3vw,24px) 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <Funnel size={22} weight="fill" color="var(--color-primary)" />
            <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Pipeline Commercial</h1>
            <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>{openCount} opportunité{openCount > 1 ? 's' : ''} ouverte{openCount > 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => openModal()}
          style={{ ...btnPrimary, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Plus size={15} weight="bold" /> Nouvelle opportunité
        </button>
      </div>

      {/* KPI bar */}
      <div style={{ padding: '0 clamp(12px,3vw,24px)', marginBottom: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: '10px' }}>
          {[
            { label: 'Pipeline total', value: fmtFCFA(totalPipeline), Icon: CurrencyCircleDollar, col: 'var(--color-primary)' },
            { label: 'Prévision pondérée', value: fmtFCFA(weightedForecast), Icon: ChartBar, col: '#1d4ed8' },
            { label: 'Opportunités ouvertes', value: String(openCount), Icon: Funnel, col: '#7c3aed' },
            { label: 'Taux de conversion', value: `${convRate} %`, Icon: TrendUp, col: '#15803d' },
          ].map(({ label, value, Icon, col }) => (
            <div key={label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '12px', padding: '14px 16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
                <Icon size={16} weight="fill" color={col} />
              </div>
              <span style={{ fontSize: '18px', fontWeight: 800, color: '#1e293b' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Kanban */}
      <div style={{ flex: 1, padding: '0 clamp(12px,3vw,24px) clamp(12px,3vw,24px)', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', gap: '12px' }}>
            {[1, 2, 3].map((i) => (
              <div key={i} style={{ minWidth: '240px', flex: '1', height: '400px', borderRadius: '14px', background: 'linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
            ))}
            <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
          </div>
        ) : stages.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', gap: '12px' }}>
            <Funnel size={40} color="#94a3b8" />
            <p style={{ fontSize: '14px', color: '#94a3b8' }}>Aucune étape configurée pour le pipeline.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', minWidth: `${stages.length * 252}px`, paddingBottom: '16px' }}>
            {stages.map((stage) => {
              const stageOpps = oppsByStage(stage.id)
              const stageTotal = stageOpps.reduce((s, o) => s + o.valeur, 0)
              const isOver = dragOverStage === stage.id

              return (
                <section key={stage.id} className="pl-stage-col"
                  onDragOver={(e) => { e.preventDefault(); setDragOverStage(stage.id) }}
                  onDragLeave={() => setDragOverStage(null)}
                  onDrop={() => handleDrop(stage.id)}
                  style={{ flex: 1, minWidth: '230px', borderRadius: '14px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', border: `1px solid ${isOver ? 'var(--color-primary)' : '#e9edf5'}`, background: isOver ? 'color-mix(in srgb, var(--color-primary) 4%, #fff)' : '#f8fafc', minHeight: '300px', transition: 'all 0.15s' }}>

                  {/* Column header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <div>
                      <p style={{ margin: '0 0 2px', fontSize: '12px', fontWeight: 700, color: '#1e293b' }}>{stage.nom}</p>
                      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>{fmtFCFA(stageTotal)}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#e9edf5', color: '#64748b' }}>{stageOpps.length}</span>
                      <button className="pl-add-btn" onClick={() => openModal(stage.id)} title="Ajouter dans cette étape"
                        style={{ width: '24px', height: '24px', borderRadius: '7px', border: 'none', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.15s' }}>
                        <Plus size={13} weight="bold" />
                      </button>
                    </div>
                  </div>

                  {stageOpps.length === 0 ? (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '10px', border: '2px dashed #e2e8f0', minHeight: '120px' }}>
                      <p style={{ fontSize: '12px', color: '#cbd5e1', margin: 0 }}>Glisser ici</p>
                    </div>
                  ) : (
                    stageOpps.map((opp) => {
                      const ps = probStyle(opp.probabilite)
                      return (
                        <article key={opp.id} className="pl-opp-card"
                          draggable
                          onDragStart={() => setDraggedId(opp.id)}
                          onDragEnd={() => { setDraggedId(null); setDragOverStage(null) }}
                          style={{ background: '#fff', border: `1px solid ${draggedId === opp.id ? 'var(--color-primary)' : '#e9edf5'}`, borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px', cursor: 'grab', opacity: draggedId === opp.id ? 0.4 : 1, transition: 'all 0.15s', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                          <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b', lineHeight: 1.3 }}>{opp.nom}</p>
                          {opp.customer && (
                            <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opp.customer.nom}</p>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{fmtFCFA(opp.valeur)}</span>
                            <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: ps.bg, color: ps.color }}>{opp.probabilite}%</span>
                          </div>
                        </article>
                      )
                    })
                  )}
                </section>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="pl-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', gap: '20px', padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>Nouvelle opportunité</h2>
              <button onClick={() => setShowModal(false)}
                style={{ width: '32px', height: '32px', borderRadius: '8px', border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                <X size={15} weight="bold" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={labelCls}>Titre de l'opportunité *</label>
                <input className="st-input" type="text" value={form.nom}
                  onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))}
                  placeholder="Ex : Contrat annuel IT" style={inputCls} autoFocus />
              </div>

              <div>
                <label style={labelCls}>Client</label>
                <select className="st-input" value={form.customerId}
                  onChange={(e) => setForm((f) => ({ ...f, customerId: Number(e.target.value) }))}
                  style={{ ...inputCls, appearance: 'none' }}>
                  <option value={0}>— Sélectionner un client —</option>
                  {customers.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.nom}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelCls}>Montant (FCFA)</label>
                  <input className="st-input" type="number" min={0} value={form.valeur || ''}
                    onChange={(e) => setForm((f) => ({ ...f, valeur: Number(e.target.value) }))}
                    placeholder="0" style={inputCls} />
                </div>
                <div>
                  <label style={labelCls}>Probabilité (%)</label>
                  <input className="st-input" type="number" min={0} max={100} value={form.probabilite}
                    onChange={(e) => setForm((f) => ({ ...f, probabilite: Number(e.target.value) }))}
                    style={inputCls} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={labelCls}>Étape</label>
                  <select className="st-input" value={form.stageId}
                    onChange={(e) => setForm((f) => ({ ...f, stageId: Number(e.target.value) }))}
                    style={{ ...inputCls, appearance: 'none' }}>
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>{s.nom}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelCls}>Prochaine action</label>
                  <input className="st-input" type="date" value={form.dateProchaineAction ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, dateProchaineAction: e.target.value }))}
                    style={inputCls} />
                </div>
              </div>
            </div>

            {createMutation.isError && (
              <p style={{ margin: 0, fontSize: '12px', color: '#dc2626' }}>
                {(createMutation.error as any)?.response?.data?.error ?? 'Erreur lors de la création.'}
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowModal(false)} style={btnOutline}>Annuler</button>
              <button onClick={() => createMutation.mutate(form)}
                disabled={createMutation.isPending || !form.nom || !form.stageId}
                style={{ ...btnPrimary, opacity: (createMutation.isPending || !form.nom || !form.stageId) ? 0.6 : 1 }}>
                {createMutation.isPending ? 'Création…' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
