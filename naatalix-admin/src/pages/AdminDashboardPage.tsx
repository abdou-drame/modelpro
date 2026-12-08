import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { backofficeApi, type AdminCompany } from '@/lib/adminApi'

const ACCENT = '#0d9488'
const BORDER = '#e9edf5'

function fmt(n?: number | null) {
  if (n == null) return '—'
  return new Intl.NumberFormat('fr-FR').format(n)
}
function fmtMoney(n?: number | null) {
  if (n == null) return '—'
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF', maximumFractionDigits: 0 }).format(n)
}
function fmtDate(d: string) {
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

function Badge({ statut }: { statut?: string | null }) {
  const s = STATUT[statut ?? 'inactif'] ?? STATUT.inactif
  return (
    <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'2px 10px', borderRadius:20, background:s.bg, color:s.color, fontSize:12, fontWeight:600 }}>
      <span style={{ width:6, height:6, borderRadius:'50%', background:s.color }} />
      {s.label}
    </span>
  )
}

function KpiCard({ label, value, sub, icon, color, trend }: {
  label: string; value: string | number; sub?: string
  icon: React.ReactNode; color: string; trend?: { dir: 'up' | 'down'; val: string }
}) {
  return (
    <div style={{ background:'#fff', borderRadius:12, padding:'18px 20px', border:`1px solid ${BORDER}`, display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between' }}>
        <div style={{ width:38, height:38, borderRadius:9, background:`${color}18`, display:'flex', alignItems:'center', justifyContent:'center', color }}>
          {icon}
        </div>
        {trend && (
          <span style={{ fontSize:12, fontWeight:600, color: trend.dir === 'up' ? '#16a34a' : '#ef4444', display:'flex', alignItems:'center', gap:3 }}>
            {trend.dir === 'up' ? '↑' : '↓'} {trend.val}
          </span>
        )}
      </div>
      <div>
        <div style={{ fontSize:'clamp(20px,2.5vw,26px)', fontWeight:700, color:'#0f172a', lineHeight:1.2 }}>{value}</div>
        <div style={{ fontSize:13, color:'#64748b', marginTop:2 }}>{label}</div>
        {sub && <div style={{ fontSize:12, color:'#94a3b8', marginTop:2 }}>{sub}</div>}
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const navigate = useNavigate()

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => backofficeApi.getStats().then(r => r.data),
  })

  const { data: recentData, isLoading: recentLoading } = useQuery({
    queryKey: ['admin-companies-recent'],
    queryFn: () => backofficeApi.listCompanies({ limit: 8, sort: 'createdAt' }).then(r => r.data),
  })

  const companies = recentData?.data ?? []
  const actives    = stats?.abonnementsParStatut?.actif ?? 0
  const suspendues = stats?.abonnementsParStatut?.suspendu ?? 0
  const expirees   = stats?.abonnementsParStatut?.expire ?? 0
  const trials     = stats?.abonnementsParStatut?.essai ?? 0
  const total      = stats?.entreprises ?? 0
  const nouveauCeMois = stats?.nouveauCeMois ?? 0
  const totalUsers = stats?.utilisateursEntreprises ?? 0
  const mrr = stats?.revenuMensuelRecurrent
  const arr = mrr ? mrr * 12 : null

  function pct(v: number) { return total ? Math.round((v / total) * 100) : 0 }

  return (
    <>
      <style>{`
        .ad-g4 { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; }
        .ad-g2 { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
        @media(max-width:1100px){ .ad-g4{ grid-template-columns:repeat(2,1fr); } }
        @media(max-width:640px){ .ad-g4,.ad-g2{ grid-template-columns:1fr; } }
        .ad-table { width:100%; border-collapse:collapse; }
        .ad-table th { padding:10px 14px; text-align:left; font-size:11px; font-weight:600; color:#94a3b8; text-transform:uppercase; letter-spacing:.5px; border-bottom:1px solid ${BORDER}; background:#f8fafc; }
        .ad-table td { padding:12px 14px; font-size:14px; color:#334155; border-bottom:1px solid ${BORDER}; }
        .ad-table tr:last-child td { border-bottom:none; }
        .ad-table tbody tr:hover td { background:#f0fdfa; cursor:pointer; }
        .ad-sk { background:linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%); background-size:200% 100%; animation:sk 1.4s infinite; border-radius:5px; }
        @keyframes sk { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
      `}</style>

      <div className="ad-g4" style={{ marginBottom:20 }}>
        {statsLoading
          ? Array.from({length:4}).map((_,i) => (
            <div key={i} style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, padding:20 }}>
              <div className="ad-sk" style={{ width:38, height:38, marginBottom:12 }} />
              <div className="ad-sk" style={{ width:'50%', height:24, marginBottom:6 }} />
              <div className="ad-sk" style={{ width:'70%', height:14 }} />
            </div>
          ))
          : <>
            <KpiCard label="Entreprises actives" value={fmt(actives)} sub={`${fmt(total)} total`} color={ACCENT}
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5"/></svg>}
            />
            <KpiCard label="Utilisateurs totaux" value={fmt(totalUsers)} color="#3b82f6"
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
            />
            <KpiCard label="Nouvelles ce mois" value={fmt(nouveauCeMois)} sub="inscriptions récentes" color="#8b5cf6"
              trend={nouveauCeMois > 0 ? { dir:'up', val:`+${nouveauCeMois}` } : undefined}
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>}
            />
            <KpiCard label="En période d'essai" value={fmt(trials)} sub="comptes trial actifs" color="#f59e0b"
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
            />
          </>
        }
      </div>

      <div className="ad-g2" style={{ marginBottom:20 }}>
        {/* Distribution */}
        <div style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, padding:'20px 22px' }}>
          <div style={{ fontWeight:600, fontSize:15, color:'#1e293b', marginBottom:16 }}>Répartition des statuts</div>
          {!statsLoading && total > 0 ? (
            <>
              <div style={{ display:'flex', borderRadius:6, overflow:'hidden', height:10, marginBottom:16 }}>
                {[{ v:actives, c:'#16a34a' },{ v:trials, c:'#3b82f6' },{ v:expirees, c:'#d97706' },{ v:suspendues, c:'#ef4444' }].map(({v,c},i) =>
                  pct(v) > 0 ? <div key={i} style={{ flex:`0 0 ${pct(v)}%`, background:c }} /> : null
                )}
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px 16px' }}>
                {[{ l:'Actives', v:actives, c:'#16a34a' },{ l:'En trial', v:trials, c:'#3b82f6' },{ l:'Expirées', v:expirees, c:'#d97706' },{ l:'Suspendues', v:suspendues, c:'#ef4444' }].map(r => (
                  <div key={r.l} style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <div style={{ width:10, height:10, borderRadius:2, background:r.c, flexShrink:0 }} />
                    <span style={{ fontSize:13, color:'#475569', flex:1 }}>{r.l}</span>
                    <span style={{ fontSize:13, fontWeight:600, color:'#1e293b' }}>{fmt(r.v)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : statsLoading ? <div className="ad-sk" style={{ height:80 }} /> : <div style={{ color:'#94a3b8', fontSize:13 }}>Aucune donnée</div>}
        </div>

        {/* MRR */}
        <div style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, padding:'20px 22px' }}>
          <div style={{ fontWeight:600, fontSize:15, color:'#1e293b', marginBottom:16 }}>Revenus</div>
          {!statsLoading ? (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              <div style={{ padding:'14px 16px', borderRadius:10, background:`${ACCENT}0d`, border:`1px solid ${ACCENT}25` }}>
                <div style={{ color:'#475569', fontSize:12, fontWeight:500, marginBottom:4 }}>MRR</div>
                <div style={{ fontSize:24, fontWeight:700, color:'#0f172a' }}>{fmtMoney(mrr)}</div>
              </div>
              <div style={{ padding:'12px 16px', borderRadius:10, background:'#f8fafc', border:`1px solid ${BORDER}` }}>
                <div style={{ color:'#475569', fontSize:12, fontWeight:500, marginBottom:4 }}>ARR</div>
                <div style={{ fontSize:20, fontWeight:700, color:'#1e293b' }}>{fmtMoney(arr ?? (mrr ? mrr * 12 : null))}</div>
              </div>
            </div>
          ) : <div style={{ display:'flex', flexDirection:'column', gap:10 }}><div className="ad-sk" style={{ height:70 }} /><div className="ad-sk" style={{ height:60 }} /></div>}
        </div>
      </div>

      {/* Recent companies */}
      <div style={{ background:'#fff', borderRadius:12, border:`1px solid ${BORDER}`, overflow:'hidden' }}>
        <div style={{ padding:'16px 22px', borderBottom:`1px solid ${BORDER}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div style={{ fontWeight:600, fontSize:15, color:'#1e293b' }}>Dernières inscriptions</div>
          <button onClick={() => navigate('/companies')}
            style={{ border:'none', background:'none', cursor:'pointer', color:ACCENT, fontSize:13, fontWeight:500, display:'flex', alignItems:'center', gap:4 }}>
            Voir tout <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
        <div style={{ overflowX:'auto', scrollbarWidth:'none' }}>
          <table className="ad-table" style={{ minWidth:560 }}>
            <thead><tr><th>Entreprise</th><th>Plan</th><th>Membres</th><th>Inscription</th><th>Statut</th></tr></thead>
            <tbody>
              {recentLoading
                ? Array.from({length:5}).map((_,i) => <tr key={i}>{Array.from({length:5}).map((__,j) => <td key={j}><div className="ad-sk" style={{ height:14, width:j===0?'80%':'50%' }} /></td>)}</tr>)
                : companies.length === 0
                  ? <tr><td colSpan={5} style={{ textAlign:'center', color:'#94a3b8', padding:'32px 0' }}>Aucune entreprise</td></tr>
                  : companies.map((c: AdminCompany) => (
                    <tr key={c.id} onClick={() => navigate(`/companies/${c.id}`)}>
                      <td>
                        <div style={{ fontWeight:600, color:'#1e293b' }}>{c.nom}</div>
                        {c.email && <div style={{ fontSize:12, color:'#94a3b8' }}>{c.email}</div>}
                      </td>
                      <td style={{ fontSize:13, color:'#475569' }}>{c.abonnement?.plan?.nom ?? '—'}</td>
                      <td style={{ fontWeight:500 }}>{c.membresCount ?? '—'}</td>
                      <td style={{ color:'#64748b', fontSize:13 }}>{fmtDate(c.createdAt)}</td>
                      <td><Badge statut={c.abonnement?.statutEffectif ?? c.abonnement?.statut} /></td>
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
