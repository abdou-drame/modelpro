import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { backofficeApi, type AdminCompany } from '@/lib/adminApi'
import { useAdminAuthStore } from '@/store/adminAuthStore'

const ACCENT = '#0d9488'
const BORDER = '#e9edf5'

function fmtDate(d?: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
}

const STATUT: Record<string, { label: string; bg: string; color: string }> = {
  actif:    { label: 'Actif',    bg: '#dcfce7', color: '#16a34a' },
  suspendu: { label: 'Suspendu', bg: '#fee2e2', color: '#ef4444' },
  expire:   { label: 'Expiré',   bg: '#fef9c3', color: '#d97706' },
  essai:    { label: 'Essai',    bg: '#eff6ff', color: '#3b82f6' },
  annule:   { label: 'Annulé',   bg: '#f1f5f9', color: '#94a3b8' },
  inactif:  { label: 'Inactif',  bg: '#f1f5f9', color: '#94a3b8' },
}

const PLAN_BADGE: Record<string, { bg: string; color: string }> = {
  starter:    { bg: '#f1f5f9', color: '#475569' },
  pro:        { bg: '#eff6ff', color: '#3b82f6' },
  enterprise: { bg: '#faf5ff', color: '#7c3aed' },
}

function StatusBadge({ statut }: { statut?: string | null }) {
  const s = STATUT[statut ?? 'inactif'] ?? STATUT.inactif
  return (
    <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'3px 10px', borderRadius:20, background:s.bg, color:s.color, fontSize:12, fontWeight:600 }}>
      <span style={{ width:6, height:6, borderRadius:'50%', background:s.color }} />{s.label}
    </span>
  )
}

function PlanBadge({ plan }: { plan?: string | null }) {
  if (!plan) return <span style={{ color:'#94a3b8', fontSize:13 }}>—</span>
  const s = PLAN_BADGE[plan.toLowerCase()] ?? { bg:'#f1f5f9', color:'#475569' }
  return <span style={{ padding:'2px 10px', borderRadius:20, background:s.bg, color:s.color, fontSize:12, fontWeight:600, textTransform:'capitalize' }}>{plan}</span>
}

interface ConfirmModal { companyId: number; companyNom: string; action: 'suspend' | 'reactivate' }

const FILTERS = ['tous', 'actif', 'essai', 'expire', 'suspendu']

export default function AdminCompaniesPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { platformRole } = useAdminAuthStore()
  const isSuperadmin = platformRole === 'superadmin'

  const [search, setSearch] = useState('')
  const [filterStatut, setFilterStatut] = useState('tous')
  const [page, setPage] = useState(1)
  const [confirm, setConfirm] = useState<ConfirmModal | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-companies', search, filterStatut, page],
    queryFn: () => backofficeApi.listCompanies({ search: search || undefined, statutAbonnement: filterStatut === 'tous' ? undefined : filterStatut, page, limit: 20 }).then(r => r.data),
  })

  const companies = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const suspendMut = useMutation({ mutationFn: (id: number) => backofficeApi.suspendCompany(id), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-companies'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); setConfirm(null) } })
  const reactivateMut = useMutation({ mutationFn: (id: number) => backofficeApi.reactivateCompany(id), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-companies'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); setConfirm(null) } })

  const actLoading = suspendMut.isPending || reactivateMut.isPending

  return (
    <>
      <style>{`
        .ac-search { flex:1; min-width:200px; padding:9px 14px 9px 36px; border:1.5px solid ${BORDER}; border-radius:8px; font-size:14px; color:#1e293b; background:#fff; outline:none; transition:border-color .15s; }
        .ac-search:focus { border-color:${ACCENT}; }
        .ac-chip { padding:7px 14px; border-radius:20px; border:1.5px solid ${BORDER}; background:#fff; font-size:13px; font-weight:500; color:#64748b; cursor:pointer; transition:all .15s; white-space:nowrap; }
        .ac-chip:hover { border-color:${ACCENT}; color:${ACCENT}; }
        .ac-chip.on { background:${ACCENT}; border-color:${ACCENT}; color:#fff; }
        .ac-table { width:100%; border-collapse:collapse; }
        .ac-table th { padding:10px 14px; text-align:left; font-size:11px; font-weight:600; color:#94a3b8; text-transform:uppercase; letter-spacing:.5px; border-bottom:1px solid ${BORDER}; background:#f8fafc; }
        .ac-table td { padding:13px 14px; font-size:14px; color:#334155; border-bottom:1px solid ${BORDER}; vertical-align:middle; }
        .ac-table tr:last-child td { border-bottom:none; }
        .ac-table tbody tr:hover td { background:#f8fafc; }
        .ac-table tbody tr { cursor:pointer; }
        .ac-btn { padding:5px 12px; border-radius:6px; border:none; font-size:12px; font-weight:500; cursor:pointer; transition:opacity .15s; }
        .ac-btn:hover { opacity:.85; }
        .ac-btn:disabled { opacity:.4; cursor:not-allowed; }
        .ac-pg { padding:6px 12px; border-radius:7px; border:1.5px solid ${BORDER}; background:#fff; font-size:13px; font-weight:500; color:#475569; cursor:pointer; }
        .ac-pg:hover:not(:disabled) { border-color:${ACCENT}; color:${ACCENT}; }
        .ac-pg:disabled { opacity:.4; cursor:not-allowed; }
        .ac-sk { background:linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%); background-size:200% 100%; animation:acsk 1.4s infinite; border-radius:5px; }
        @keyframes acsk { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
      `}</style>

      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20, flexWrap:'wrap', gap:12 }}>
        <div>
          <div style={{ fontSize:20, fontWeight:700, color:'#0f172a' }}>Entreprises</div>
          <div style={{ fontSize:13, color:'#94a3b8', marginTop:2 }}>{total > 0 ? `${total} enregistrée${total>1?'s':''}` : 'Chargement…'}</div>
        </div>
      </div>

      <div style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, padding:'14px 16px', marginBottom:16, display:'flex', flexWrap:'wrap', gap:10, alignItems:'center' }}>
        <div style={{ position:'relative', flex:'1 1 220px' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            style={{ position:'absolute', left:11, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }}>
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="text" className="ac-search" placeholder="Rechercher par nom, téléphone…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
        </div>
        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
          {FILTERS.map(f => (
            <button key={f} className={`ac-chip${filterStatut===f?' on':''}`} onClick={() => { setFilterStatut(f); setPage(1) }}>
              {f === 'tous' ? 'Tous' : STATUT[f]?.label ?? f}
            </button>
          ))}
        </div>
      </div>

      <div style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, overflow:'hidden' }}>
        <div style={{ overflowX:'auto', scrollbarWidth:'none' }}>
          <table className="ac-table" style={{ minWidth:700 }}>
            <thead>
              <tr>
                <th>Entreprise</th><th>Plan</th><th>Membres</th><th>Expiration</th><th>Inscription</th><th>Statut</th>
                {isSuperadmin && <th style={{ textAlign:'right' }}>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {isLoading
                ? Array.from({length:8}).map((_,i) => <tr key={i}>{Array.from({length:isSuperadmin?7:6}).map((__,j) => <td key={j}><div className="ac-sk" style={{ height:14, width:j===0?'75%':'50%' }} /></td>)}</tr>)
                : companies.length === 0
                  ? <tr><td colSpan={isSuperadmin?7:6} style={{ textAlign:'center', padding:'48px 0', color:'#94a3b8' }}>{search || filterStatut!=='tous' ? 'Aucun résultat' : 'Aucune entreprise'}</td></tr>
                  : companies.map((c: AdminCompany) => {
                    const statut = c.abonnement?.statutEffectif ?? c.abonnement?.statut ?? 'inactif'
                    return (
                      <tr key={c.id} onClick={() => navigate(`/companies/${c.id}`)}>
                        <td>
                          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                            <div style={{ width:34, height:34, borderRadius:8, flexShrink:0, background:`${ACCENT}18`, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:13, color:ACCENT }}>
                              {c.nom.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight:600, color:'#1e293b' }}>{c.nom}</div>
                              <div style={{ fontSize:12, color:'#94a3b8' }}>{c.telephone ?? c.email ?? '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td><PlanBadge plan={c.abonnement?.plan?.nom} /></td>
                        <td style={{ fontWeight:500 }}>{c.membresCount ?? '—'}</td>
                        <td style={{ fontSize:13, color:'#64748b' }}>{fmtDate(c.abonnement?.dateFinPeriode ?? undefined)}</td>
                        <td style={{ fontSize:13, color:'#64748b' }}>{fmtDate(c.createdAt)}</td>
                        <td><StatusBadge statut={statut} /></td>
                        {isSuperadmin && (
                          <td style={{ textAlign:'right' }} onClick={e => e.stopPropagation()}>
                            {statut === 'suspendu'
                              ? <button className="ac-btn" style={{ background:'#dcfce7', color:'#16a34a' }} onClick={() => setConfirm({ companyId:c.id, companyNom:c.nom, action:'reactivate' })}>Réactiver</button>
                              : <button className="ac-btn" style={{ background:'#fee2e2', color:'#ef4444' }} onClick={() => setConfirm({ companyId:c.id, companyNom:c.nom, action:'suspend' })}>Suspendre</button>
                            }
                          </td>
                        )}
                      </tr>
                    )
                  })
              }
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div style={{ padding:'14px 16px', borderTop:`1px solid ${BORDER}`, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
            <span style={{ fontSize:13, color:'#64748b' }}>Page {page}/{totalPages} · {total} résultat{total>1?'s':''}</span>
            <div style={{ display:'flex', gap:6 }}>
              <button className="ac-pg" onClick={() => setPage(p=>p-1)} disabled={page<=1}>‹</button>
              {Array.from({length:Math.min(totalPages,5)},(_,i) => { const p = page<=3 ? i+1 : page-2+i; if(p<1||p>totalPages) return null; return <button key={p} className="ac-pg" onClick={() => setPage(p)} style={p===page ? { background:ACCENT, borderColor:ACCENT, color:'#fff' } : {}}>{p}</button> })}
              <button className="ac-pg" onClick={() => setPage(p=>p+1)} disabled={page>=totalPages}>›</button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm modal */}
      {confirm && (
        <div style={{ position:'fixed', inset:0, zIndex:100, background:'rgba(0,0,0,.45)', backdropFilter:'blur(4px)', display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}
          onClick={() => !actLoading && setConfirm(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background:'#fff', borderRadius:14, padding:'28px 28px 24px', width:'100%', maxWidth:400, boxShadow:'0 20px 60px rgba(0,0,0,.15)' }}>
            <div style={{ width:48, height:48, borderRadius:12, marginBottom:16, background:confirm.action==='suspend'?'#fee2e2':'#dcfce7', display:'flex', alignItems:'center', justifyContent:'center' }}>
              {confirm.action==='suspend'
                ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              }
            </div>
            <div style={{ fontWeight:700, fontSize:17, color:'#0f172a', marginBottom:8 }}>
              {confirm.action==='suspend' ? "Suspendre l'entreprise" : "Réactiver l'entreprise"}
            </div>
            <div style={{ fontSize:14, color:'#475569', lineHeight:1.5, marginBottom:24 }}>
              {confirm.action==='suspend'
                ? <>Voulez-vous suspendre <strong>{confirm.companyNom}</strong> ? Tous les membres perdront l'accès.</>
                : <>Voulez-vous réactiver <strong>{confirm.companyNom}</strong> ?</>
              }
            </div>
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <button onClick={() => setConfirm(null)} disabled={actLoading} style={{ padding:'9px 18px', borderRadius:8, border:`1.5px solid ${BORDER}`, background:'#fff', fontSize:14, fontWeight:500, color:'#475569', cursor:'pointer' }}>Annuler</button>
              <button onClick={() => confirm.action==='suspend' ? suspendMut.mutate(confirm.companyId) : reactivateMut.mutate(confirm.companyId)} disabled={actLoading}
                style={{ padding:'9px 18px', borderRadius:8, border:'none', fontSize:14, fontWeight:600, cursor:'pointer', background:confirm.action==='suspend'?'#ef4444':'#16a34a', color:'#fff', opacity:actLoading?.7:1 }}>
                {actLoading ? 'En cours…' : confirm.action==='suspend' ? 'Suspendre' : 'Réactiver'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
