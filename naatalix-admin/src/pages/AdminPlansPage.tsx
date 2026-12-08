import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { backofficeApi } from '@/lib/adminApi'
import { useAdminAuthStore } from '@/store/adminAuthStore'

interface Plan {
  id: number
  code: string
  nom: string
  prixMensuel: number
  prixAnnuel: number
  maxUtilisateurs: number | null
  maxSites: number | null
  essaiJours: number
  actif: boolean
  features: string
}

const fmt = (n: number) =>
  new Intl.NumberFormat('fr-SN', { style: 'currency', currency: 'XOF', maximumFractionDigits: 0 }).format(n)

const EMPTY: Omit<Plan, 'id'> = {
  code: '', nom: '', prixMensuel: 0, prixAnnuel: 0,
  maxUtilisateurs: null, maxSites: null, essaiJours: 14, actif: true, features: '[]',
}

export default function AdminPlansPage() {
  const { platformRole } = useAdminAuthStore()
  const isSuperadmin = platformRole === 'superadmin'
  const qc = useQueryClient()

  const [modal, setModal] = useState<'create' | 'edit' | null>(null)
  const [form, setForm] = useState<Omit<Plan, 'id'>>(EMPTY)
  const [editId, setEditId] = useState<number | null>(null)
  const [err, setErr] = useState('')

  const { data: plans = [], isLoading } = useQuery<Plan[]>({
    queryKey: ['admin-plans'],
    queryFn: () => backofficeApi.listPlans(),
  })

  const createMut = useMutation({
    mutationFn: (data: Omit<Plan, 'id'>) => backofficeApi.createPlan(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-plans'] }); closeModal() },
    onError: (e: any) => setErr(e?.response?.data?.error || 'Erreur'),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Plan> }) => backofficeApi.updatePlan(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-plans'] }); closeModal() },
    onError: (e: any) => setErr(e?.response?.data?.error || 'Erreur'),
  })

  function openCreate() {
    setForm(EMPTY); setEditId(null); setErr(''); setModal('create')
  }

  function openEdit(p: Plan) {
    setForm({ code: p.code, nom: p.nom, prixMensuel: p.prixMensuel, prixAnnuel: p.prixAnnuel, maxUtilisateurs: p.maxUtilisateurs, maxSites: p.maxSites, essaiJours: p.essaiJours, actif: p.actif, features: p.features })
    setEditId(p.id); setErr(''); setModal('edit')
  }

  function closeModal() { setModal(null); setErr('') }

  function submit() {
    setErr('')
    const payload = {
      ...form,
      features: (() => { try { return JSON.parse(form.features) } catch { return [] } })(),
    }
    if (modal === 'create') createMut.mutate(payload as any)
    else if (modal === 'edit' && editId) updateMut.mutate({ id: editId, data: payload as any })
  }

  const saving = createMut.isPending || updateMut.isPending

  return (
    <>
      <style>{`
        .pl-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; }
        .pl-title { font-size:22px; font-weight:700; color:#0f172a; margin:0; }
        .pl-btn-new { display:flex; align-items:center; gap:8px; padding:9px 18px; background:#0d9488; color:#fff; border:none; border-radius:8px; font-size:14px; font-weight:600; cursor:pointer; }
        .pl-btn-new:hover { background:#0a7c72; }
        .pl-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:20px; }
        .pl-card { background:#fff; border:1px solid #e9edf5; border-radius:12px; padding:24px; display:flex; flex-direction:column; gap:12px; }
        .pl-card-head { display:flex; align-items:center; justify-content:space-between; }
        .pl-code { font-size:11px; font-weight:700; color:#0d9488; background:#f0fdfa; padding:3px 8px; border-radius:20px; text-transform:uppercase; letter-spacing:.5px; }
        .pl-card-nom { font-size:18px; font-weight:700; color:#0f172a; }
        .pl-badge-off { font-size:11px; color:#ef4444; background:#fef2f2; padding:2px 8px; border-radius:20px; font-weight:600; }
        .pl-prices { display:flex; gap:16px; }
        .pl-price-block { flex:1; }
        .pl-price-label { font-size:11px; color:#64748b; margin-bottom:2px; }
        .pl-price-val { font-size:16px; font-weight:700; color:#0f172a; }
        .pl-price-period { font-size:11px; color:#94a3b8; }
        .pl-meta { display:flex; flex-wrap:wrap; gap:8px; }
        .pl-meta-chip { font-size:12px; color:#475569; background:#f8fafc; border:1px solid #e9edf5; padding:3px 10px; border-radius:20px; }
        .pl-actions { margin-top:auto; padding-top:12px; border-top:1px solid #f1f5f9; }
        .pl-btn-edit { width:100%; padding:8px; background:#f8fafc; border:1px solid #e9edf5; border-radius:7px; font-size:13px; color:#334155; cursor:pointer; font-weight:500; }
        .pl-btn-edit:hover { background:#f1f5f9; }
        .pl-skeleton { background:#f1f5f9; border-radius:12px; height:220px; }
        .modal-backdrop { position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:200; display:flex; align-items:center; justify-content:center; padding:20px; }
        .modal-box { background:#fff; border-radius:16px; padding:28px; width:100%; max-width:500px; max-height:90vh; overflow-y:auto; }
        .modal-title { font-size:18px; font-weight:700; color:#0f172a; margin:0 0 20px; }
        .modal-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        .modal-field { display:flex; flex-direction:column; gap:5px; margin-bottom:12px; }
        .modal-label { font-size:12px; font-weight:600; color:#475569; }
        .modal-input { padding:9px 12px; border:1.5px solid #e9edf5; border-radius:8px; font-size:14px; color:#0f172a; outline:none; width:100%; box-sizing:border-box; }
        .modal-input:focus { border-color:#0d9488; }
        .modal-check-row { display:flex; align-items:center; gap:8px; margin-bottom:16px; }
        .modal-check-row label { font-size:14px; color:#334155; }
        .modal-err { color:#ef4444; font-size:13px; margin-bottom:12px; }
        .modal-footer { display:flex; gap:10px; justify-content:flex-end; margin-top:4px; }
        .btn-cancel { padding:9px 18px; border:1.5px solid #e9edf5; border-radius:8px; background:#fff; color:#475569; font-size:14px; cursor:pointer; }
        .btn-save { padding:9px 20px; background:#0d9488; color:#fff; border:none; border-radius:8px; font-size:14px; font-weight:600; cursor:pointer; }
        .btn-save:disabled { opacity:.6; cursor:not-allowed; }
        @media(max-width:600px) { .modal-row { grid-template-columns:1fr; } }
      `}</style>

      <div className="pl-header">
        <h1 className="pl-title">Plans d'abonnement</h1>
        {isSuperadmin && (
          <button className="pl-btn-new" onClick={openCreate}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Nouveau plan
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="pl-grid">
          {[0,1,2].map(i => <div key={i} className="pl-skeleton" />)}
        </div>
      ) : (
        <div className="pl-grid">
          {plans.map(p => (
            <div key={p.id} className="pl-card">
              <div className="pl-card-head">
                <span className="pl-code">{p.code}</span>
                {!p.actif && <span className="pl-badge-off">Inactif</span>}
              </div>
              <div className="pl-card-nom">{p.nom}</div>
              <div className="pl-prices">
                <div className="pl-price-block">
                  <div className="pl-price-label">Mensuel</div>
                  <div className="pl-price-val">{fmt(p.prixMensuel)}</div>
                  <div className="pl-price-period">/mois</div>
                </div>
                <div className="pl-price-block">
                  <div className="pl-price-label">Annuel</div>
                  <div className="pl-price-val">{fmt(p.prixAnnuel)}</div>
                  <div className="pl-price-period">/an</div>
                </div>
              </div>
              <div className="pl-meta">
                <span className="pl-meta-chip">{p.maxUtilisateurs === null ? 'Illimité' : `${p.maxUtilisateurs} users`}</span>
                <span className="pl-meta-chip">{p.maxSites === null ? 'Sites illimités' : `${p.maxSites} sites`}</span>
                <span className="pl-meta-chip">{p.essaiJours}j essai</span>
              </div>
              {isSuperadmin && (
                <div className="pl-actions">
                  <button className="pl-btn-edit" onClick={() => openEdit(p)}>
                    Modifier ce plan
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" onClick={e => { if (e.target === e.currentTarget) closeModal() }}>
          <div className="modal-box">
            <h2 className="modal-title">{modal === 'create' ? 'Nouveau plan' : 'Modifier le plan'}</h2>

            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Code (unique)</label>
                <input className="modal-input" value={form.code} onChange={e => setForm(f => ({...f, code: e.target.value}))} placeholder="ex: starter" disabled={modal === 'edit'} />
              </div>
              <div className="modal-field">
                <label className="modal-label">Nom affiché</label>
                <input className="modal-input" value={form.nom} onChange={e => setForm(f => ({...f, nom: e.target.value}))} placeholder="ex: Starter" />
              </div>
            </div>

            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Prix mensuel (XOF)</label>
                <input className="modal-input" type="number" value={form.prixMensuel} onChange={e => setForm(f => ({...f, prixMensuel: Number(e.target.value)}))} />
              </div>
              <div className="modal-field">
                <label className="modal-label">Prix annuel (XOF)</label>
                <input className="modal-input" type="number" value={form.prixAnnuel} onChange={e => setForm(f => ({...f, prixAnnuel: Number(e.target.value)}))} />
              </div>
            </div>

            <div className="modal-row">
              <div className="modal-field">
                <label className="modal-label">Max utilisateurs (vide = illimité)</label>
                <input className="modal-input" type="number" value={form.maxUtilisateurs ?? ''} onChange={e => setForm(f => ({...f, maxUtilisateurs: e.target.value === '' ? null : Number(e.target.value)}))} placeholder="illimité" />
              </div>
              <div className="modal-field">
                <label className="modal-label">Max sites (vide = illimité)</label>
                <input className="modal-input" type="number" value={form.maxSites ?? ''} onChange={e => setForm(f => ({...f, maxSites: e.target.value === '' ? null : Number(e.target.value)}))} placeholder="illimité" />
              </div>
            </div>

            <div className="modal-field">
              <label className="modal-label">Durée d'essai (jours)</label>
              <input className="modal-input" type="number" value={form.essaiJours} onChange={e => setForm(f => ({...f, essaiJours: Number(e.target.value)}))} style={{width: '50%'}} />
            </div>

            <div className="modal-field">
              <label className="modal-label">Fonctionnalités (JSON array, ex: ["crm","stock"])</label>
              <input className="modal-input" value={form.features} onChange={e => setForm(f => ({...f, features: e.target.value}))} placeholder='["crm", "stock"]' />
            </div>

            {modal === 'edit' && (
              <div className="modal-check-row">
                <input id="actif-check" type="checkbox" checked={form.actif} onChange={e => setForm(f => ({...f, actif: e.target.checked}))} />
                <label htmlFor="actif-check">Plan actif (visible aux nouvelles souscriptions)</label>
              </div>
            )}

            {err && <div className="modal-err">{err}</div>}

            <div className="modal-footer">
              <button className="btn-cancel" onClick={closeModal}>Annuler</button>
              <button className="btn-save" onClick={submit} disabled={saving}>
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
