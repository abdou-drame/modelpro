import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tasksApi } from '@/lib/api'
import type { CrmTask } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import UpgradePrompt from '@/components/UpgradePrompt'

type TaskType   = CrmTask['type']
type TaskStatut = CrmTask['statut']

/* ── Icons ───────────────────────────────────────────────────────────────────── */
const IcoCheck = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
const IcoBell  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
const IcoCal   = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
const IcoClock = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
const IcoUser  = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
const IcoPin   = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
const IcoFwd   = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
const IcoX     = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
const IcoPlus  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
const IcoAlert = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>

/* ── Constants ───────────────────────────────────────────────────────────────── */
const TYPE_META: Record<TaskType, { label: string; icon: React.ReactNode; bg: string; color: string }> = {
  tache:       { label: 'Tâche',         icon: <IcoCheck />, bg: '#f0f4ff', color: '#5f5ba4' },
  rappel:      { label: 'Rappel',         icon: <IcoBell />,  bg: '#fef9c3', color: '#d97706' },
  rendez_vous: { label: 'Rendez-vous',    icon: <IcoCal />,   bg: '#dcfce7', color: '#16a34a' },
}

const STATUT_META: Record<TaskStatut, { label: string; bg: string; color: string }> = {
  a_faire: { label: 'À faire',  bg: '#f0f4ff', color: '#5f5ba4' },
  fait:    { label: 'Fait',     bg: '#dcfce7', color: '#16a34a' },
  reporte: { label: 'Reporté',  bg: '#fef9c3', color: '#d97706' },
  annule:  { label: 'Annulé',   bg: '#f1f5f9', color: '#94a3b8' },
}

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

const isOverdue = (t: CrmTask) =>
  t.statut === 'a_faire' && !!t.dateEcheance && new Date(t.dateEcheance) < new Date()

const isToday = (t: CrmTask) => {
  if (!t.dateEcheance) return false
  const d = new Date(t.dateEcheance)
  const n = new Date()
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}

/* ══════════════════════════════════════════════════════════════════════════════ */

export default function TasksListPage() {
  const { canWriteCommercial, isPro } = usePermissions()
  const qc = useQueryClient()

  const [typeFilter,   setTypeFilter]   = useState<'all' | TaskType>('all')
  const [statutFilter, setStatutFilter] = useState<'all' | TaskStatut>('a_faire')
  const [reportingId,  setReportingId]  = useState<number | null>(null)
  const [reportDate,   setReportDate]   = useState('')
  const [showCreate,   setShowCreate]   = useState(false)
  const [newTitle,     setNewTitle]     = useState('')
  const [newType,      setNewType]      = useState<TaskType>('tache')
  const [newDate,      setNewDate]      = useState('')
  const [newDesc,      setNewDesc]      = useState('')

  const invalidate = () => qc.invalidateQueries({ queryKey: ['tasks'] })

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', typeFilter, statutFilter],
    queryFn:  () =>
      tasksApi.list({
        ...(typeFilter !== 'all'   ? { type: typeFilter }     : {}),
        ...(statutFilter !== 'all' ? { statut: statutFilter } : {}),
        limit: 200,
      }).then((r) => r.data),
  })

  const completeMutation = useMutation({ mutationFn: (id: number) => tasksApi.complete(id), onSuccess: invalidate })
  const reportMutation   = useMutation({
    mutationFn: ({ id, date }: { id: number; date: string }) => tasksApi.reschedule(id, { dateEcheance: date }),
    onSuccess:  () => { invalidate(); setReportingId(null); setReportDate('') },
  })
  const cancelMutation  = useMutation({ mutationFn: (id: number) => tasksApi.cancel(id, {}), onSuccess: invalidate })
  const createMutation  = useMutation({
    mutationFn: () => tasksApi.create({ titre: newTitle, type: newType, ...(newDate ? { dateEcheance: newDate } : {}), ...(newDesc ? { description: newDesc } : {}) }),
    onSuccess:  () => { invalidate(); setShowCreate(false); setNewTitle(''); setNewType('tache'); setNewDate(''); setNewDesc('') },
  })

  const tasks: CrmTask[]  = data?.data ?? []
  const overdue = useMemo(() => tasks.filter(isOverdue), [tasks])
  const todayTasks = useMemo(() => tasks.filter((t) => isToday(t) && t.statut === 'a_faire'), [tasks])

  if (!isPro) return <UpgradePrompt feature="Tâches & activités" description="Planifiez vos tâches commerciales, rappels et rendez-vous. Suivez l'activité de votre équipe et ne laissez aucune opportunité passer." />

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .task-item:hover { background: #f8fafc; }
        .task-item { transition: background 0.12s; }
        .filter-btn-t { transition: all 0.15s; border: none; cursor: pointer; flex-shrink: 0; }
        .action-btn { transition: all 0.15s; }
        .action-btn:hover { opacity: 0.8; }
        .task-new-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; }
        .filter-group { overflow-x:auto; scrollbar-width:none; flex-wrap:nowrap !important; }
        .filter-group::-webkit-scrollbar { display:none; }
        @media(max-width:480px) {
          .task-new-btn { width:100%; justify-content:center; }
          .task-row-inner { flex-wrap:wrap !important; }
          .task-row-actions { width:100%; padding-top:4px; justify-content:flex-start !important; flex-shrink:1 !important; }
          .create-btn-row { flex-wrap:wrap; }
          .create-btn-row > button { flex:1 1 auto; justify-content:center; }
        }
      `}</style>

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Tâches & Relances</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {tasks.length} tâche{tasks.length > 1 ? 's' : ''}
            {overdue.length > 0 && <span style={{ marginLeft: '8px', color: '#dc2626', fontWeight: 700 }}>· {overdue.length} en retard</span>}
          </p>
        </div>
        {canWriteCommercial && (
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="task-new-btn">
            <IcoPlus /> Nouvelle tâche
          </button>
        )}
      </div>

      {/* ── Stat chips ───────────────────────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: '10px', marginBottom: '20px' }}>
        {[
          { label: 'Total',         value: tasks.length,        bg: '#f0f4ff', color: '#5f5ba4' },
          { label: "Aujourd'hui",   value: todayTasks.length,   bg: '#dcfce7', color: '#16a34a' },
          { label: 'En retard',     value: overdue.length,      bg: overdue.length > 0 ? '#fee2e2' : '#f1f5f9', color: overdue.length > 0 ? '#dc2626' : '#94a3b8' },
          { label: 'Faites',        value: tasks.filter((t) => t.statut === 'fait').length, bg: '#f1f5f9', color: '#64748b' },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '12px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '9px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', fontWeight: 800, flexShrink: 0 }}>
              {s.value}
            </div>
            <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Quick create form ─────────────────────────────────────────────── */}
      {showCreate && (
        <div style={{ background: '#fff', border: '2px solid var(--color-primary)', borderRadius: '16px', padding: '20px', marginBottom: '16px', boxShadow: '0 4px 20px rgba(95,91,164,.12)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Nouvelle tâche</h2>
            <button onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', display: 'flex', padding: '2px' }}>
              <IcoX />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: '12px', marginBottom: '14px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>Titre *</label>
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ex : Rappeler M. Diallo après devis"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '13px', outline: 'none', boxSizing: 'border-box', background: '#f8fafc' }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                onBlur={(e) => (e.target.style.borderColor = '#e2e8f0')} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>Type</label>
              <select value={newType} onChange={(e) => setNewType(e.target.value as TaskType)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '13px', outline: 'none', background: '#f8fafc', cursor: 'pointer' }}>
                <option value="tache">Tâche</option>
                <option value="rappel">Rappel</option>
                <option value="rendez_vous">Rendez-vous</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>Échéance</label>
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '13px', outline: 'none', background: '#f8fafc' }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                onBlur={(e) => (e.target.style.borderColor = '#e2e8f0')} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '5px' }}>Description</label>
              <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Optionnel"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '13px', outline: 'none', background: '#f8fafc' }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                onBlur={(e) => (e.target.style.borderColor = '#e2e8f0')} />
            </div>
          </div>
          <div className="create-btn-row" style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => createMutation.mutate()} disabled={!newTitle.trim() || createMutation.isPending}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: !newTitle.trim() || createMutation.isPending ? 'not-allowed' : 'pointer', opacity: !newTitle.trim() || createMutation.isPending ? 0.6 : 1 }}>
              <IcoCheck /> {createMutation.isPending ? 'Création…' : 'Créer la tâche'}
            </button>
            <button onClick={() => setShowCreate(false)}
              style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* ── Filters ──────────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px', alignItems: 'center' }}>
        {/* Type filter */}
        <div className="filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {(['all', 'tache', 'rappel', 'rendez_vous'] as const).map((t) => (
            <button key={t} className="filter-btn-t"
              onClick={() => setTypeFilter(t)}
              style={{ padding: '5px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 600, background: typeFilter === t ? '#fff' : 'transparent', color: typeFilter === t ? 'var(--color-primary)' : '#94a3b8', boxShadow: typeFilter === t ? '0 1px 3px rgba(0,0,0,.08)' : 'none' }}>
              {t === 'all' ? 'Tous' : TYPE_META[t].label}
            </button>
          ))}
        </div>

        {/* Statut filter */}
        <div className="filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {(['all', 'a_faire', 'fait', 'reporte', 'annule'] as const).map((s) => (
            <button key={s} className="filter-btn-t"
              onClick={() => setStatutFilter(s)}
              style={{ padding: '5px 12px', borderRadius: '8px', fontSize: '11px', fontWeight: 600, background: statutFilter === s ? '#fff' : 'transparent', color: statutFilter === s ? 'var(--color-primary)' : '#94a3b8', boxShadow: statutFilter === s ? '0 1px 3px rgba(0,0,0,.08)' : 'none' }}>
              {s === 'all' ? 'Tous statuts' : STATUT_META[s].label}
            </button>
          ))}
        </div>

        <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: 'auto' }}>
          {tasks.length} tâche{tasks.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* ── Task list ────────────────────────────────────────────────────── */}
      <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : tasks.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucune tâche</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>Modifiez vos filtres ou créez une nouvelle tâche.</p>
          </div>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {tasks.map((task, idx) => {
              const type    = TYPE_META[task.type]
              const statut  = STATUT_META[task.statut]
              const overdue = isOverdue(task)
              const today   = isToday(task)
              const active  = task.statut === 'a_faire'
              const isRep   = reportingId === task.id

              return (
                <li key={task.id} className="task-item" style={{ borderBottom: idx < tasks.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                  <div className="task-row-inner" style={{ padding: '14px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>

                    {/* Type icon */}
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: type.bg, color: type.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '1px' }}>
                      {type.icon}
                    </div>

                    {/* Content */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 700, color: task.statut === 'fait' ? '#94a3b8' : '#1e293b', textDecoration: task.statut === 'fait' ? 'line-through' : 'none' }}>
                          {task.titre}
                        </span>
                        <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: statut.bg, color: statut.color }}>
                          {statut.label}
                        </span>
                        {overdue && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fee2e2', color: '#dc2626' }}>
                            <IcoAlert /> En retard
                          </span>
                        )}
                        {today && !overdue && (
                          <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#dcfce7', color: '#16a34a' }}>
                            Aujourd'hui
                          </span>
                        )}
                        {task.rappelActif && (
                          <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#f0f4ff', color: '#5f5ba4' }}>
                            Rappel actif
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p style={{ margin: '0 0 6px', fontSize: '12px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {task.description}
                        </p>
                      )}

                      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                        {task.customer && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#64748b' }}>
                            <IcoUser /> {task.customer.nom}
                          </span>
                        )}
                        {task.lieu && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#64748b' }}>
                            <IcoPin /> {task.lieu}
                          </span>
                        )}
                        {task.dateEcheance && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: overdue ? '#dc2626' : '#94a3b8', fontWeight: overdue ? 700 : 400 }}>
                            <IcoClock /> {fmtDate(task.dateEcheance)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    {canWriteCommercial && active && (
                      <div className="task-row-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
                        <button className="action-btn" title="Marquer comme fait"
                          onClick={() => completeMutation.mutate(task.id)}
                          disabled={completeMutation.isPending}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: 'none', fontSize: '11px', fontWeight: 700, background: '#dcfce7', color: '#16a34a', cursor: 'pointer' }}>
                          <IcoCheck /> Fait
                        </button>
                        <button className="action-btn" title="Reporter"
                          onClick={() => { setReportingId(isRep ? null : task.id); setReportDate('') }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 12px', borderRadius: '8px', border: 'none', fontSize: '11px', fontWeight: 700, background: '#f0f4ff', color: '#5f5ba4', cursor: 'pointer' }}>
                          <IcoFwd /> Reporter
                        </button>
                        <button className="action-btn" title="Annuler la tâche"
                          onClick={() => cancelMutation.mutate(task.id)}
                          disabled={cancelMutation.isPending}
                          style={{ display: 'inline-flex', alignItems: 'center', padding: '6px', borderRadius: '8px', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer' }}>
                          <IcoX />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Inline reporter form */}
                  {isRep && (
                    <div style={{ padding: '10px 18px 14px', borderTop: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>Nouvelle échéance :</span>
                      <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)}
                        style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px', outline: 'none', background: '#fff' }}
                        onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary)')}
                        onBlur={(e) => (e.target.style.borderColor = '#e2e8f0')} />
                      <button onClick={() => reportMutation.mutate({ id: task.id, date: reportDate })}
                        disabled={!reportDate || reportMutation.isPending}
                        style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: !reportDate || reportMutation.isPending ? 'not-allowed' : 'pointer', opacity: !reportDate || reportMutation.isPending ? 0.6 : 1 }}>
                        {reportMutation.isPending ? '…' : 'Confirmer'}
                      </button>
                      <button onClick={() => setReportingId(null)}
                        style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                        Annuler
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
