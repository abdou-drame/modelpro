import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/store/authStore'
import { dashboardApi, profitabilityApi, invoicesApi, stockApi } from '@/lib/api'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts'

/* ── Formatters ───────────────────────────────────────────────────────────── */
const fmt = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`
const fmtShort = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${Math.round(n / 1_000)}k`
  return String(Math.round(n))
}

/* ── SVG icons ────────────────────────────────────────────────────────────── */
const IcoInvoice = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="12" y2="17"/>
  </svg>
)
const IcoBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
  </svg>
)
const IcoClients = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
)
const IcoAlert = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
  </svg>
)
const IcoCart = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
  </svg>
)
const IcoArrow = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
  </svg>
)

/* ══════════════════════════════════════════════════════════════════════════ */

export default function DashboardPage() {
  const user    = useAuthStore((s) => s.user)
  const company = useAuthStore((s) => s.company)
  const [period, setPeriod] = useState('month')

  const plan      = (company as any)?.subscription?.plan?.code ?? 'essentiel'
  const isProPlus = plan === 'pro' || plan === 'business'
  const isBusiness = plan === 'business'

  const { data: dash, isLoading } = useQuery({
    queryKey: ['dashboard', period],
    queryFn:  () => dashboardApi.get().then((r) => r.data),
  })
  const { data: score } = useQuery({
    queryKey: ['health-score'],
    queryFn:  () => profitabilityApi.getScore().then((r) => r.data),
    enabled: isProPlus,
  })
  const { data: tresorerie } = useQuery({
    queryKey: ['tresorerie-dashboard'],
    queryFn:  () => profitabilityApi.getTresorerie({ semaines: 4 }).then((r) => r.data),
    enabled: isProPlus,
  })
  const { data: invData } = useQuery({
    queryKey: ['invoices-chart'],
    queryFn:  () => invoicesApi.list({ limit: 200 }).then((r) => r.data),
  })
  const { data: stockData } = useQuery({
    queryKey: ['stock-chart'],
    queryFn:  () => stockApi.list({ limit: 20 }).then((r) => r.data),
  })

  const companyName     = company?.nom ?? 'Mon entreprise'
  const firstName       = user?.prenom ?? ''


  const ca              = dash?.commercial?.caAnnee ?? 0
  const caMois          = dash?.commercial?.caMois ?? 0
  const creances        = dash?.finance?.creances ?? 0
  const impayesCount    = dash?.finance?.impayesCount ?? 0
  const alertesStock    = dash?.stocks?.alertesCount ?? 0
  const rupturesStock   = dash?.stocks?.rupturesCount ?? 0

  const nouveauxClients = dash?.commercial?.nouveauxClients ?? 0

  /* Pie — invoice statut */
  const invoicesList = (invData?.data ?? []) as any[]
  let paid = 0, partial = 0, unpaid = 0
  invoicesList.forEach((inv: any) => {
    const solde = inv.soldeRestant ?? inv.solde ?? 0
    if (solde <= 0)                  paid++
    else if (inv.montantPaye > 0)    partial++
    else                             unpaid++
  })
  const totalInv  = paid + partial + unpaid || 1
  const paidPct   = Math.round((paid / totalInv) * 100)
  const unpaidPct = Math.round(((partial + unpaid) / totalInv) * 100)

  /* Donut data */
  const donutData = [
    { name: 'Payées',    value: paid,             color: '#38bdf8' },
    { name: 'En attente', value: partial + unpaid, color: '#e2e8f0' },
  ].filter((d) => d.value > 0)

  /* Line chart CA — construit depuis la liste des factures pour avoir les 7 derniers mois */
  const caLineData = (() => {
    const now = new Date()
    const months = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (6 - i), 1)
      return { mois: d.toLocaleDateString('fr-FR', { month: 'short' }), year: d.getFullYear(), month: d.getMonth(), ca: 0 }
    })
    invoicesList.forEach((inv: any) => {
      if (!inv.dateEmission) return
      const d = new Date(inv.dateEmission)
      const entry = months.find((m) => m.year === d.getFullYear() && m.month === d.getMonth())
      if (entry) entry.ca += inv.totalTTC ?? 0
    })
    // S'assurer qu'on a au moins la valeur du mois courant depuis l'API dashboard
    const last = months[months.length - 1]
    if (last.ca === 0 && caMois > 0) last.ca = caMois
    return months.map(({ mois, ca }) => ({ mois, ca }))
  })()

  /* Top products */
  const topVentes = ((dash as any)?.produits?.topVentes ?? []) as { productId: number; nom: string; quantiteVendue: number; ca: number }[]

  /* Stock alerts */
  const stockItems = ((stockData?.data ?? []) as any[])
    .map((s) => ({
      nom:     s.product?.nom ?? `Produit ${s.productId}`,
      qte:     s.quantite,
      alerte:  s.quantite <= (s.product?.seuilAlerte ?? 5),
      rupture: s.quantite <= 0,
    }))
    .sort((a, b) => (a.rupture ? -1 : b.rupture ? 1 : a.alerte ? -1 : b.alerte ? 1 : 0))
    .slice(0, 6)

  /* Recent invoices */
  const recentInv = invoicesList.slice(0, 6).map((inv: any) => {
    const solde = inv.soldeRestant ?? inv.solde ?? 0
    return {
      id:      inv.id,
      numero:  inv.numero ?? `#${inv.id}`,
      client:  inv.customer?.nom ?? inv.client?.nom ?? inv.client?.prenom ?? 'Client',
      montant: inv.totalTTC ?? 0,
      statut:  solde <= 0 ? 'payée' : inv.montantPaye > 0 ? 'partielle' : 'impayée',
      date:    inv.dateEmission
        ? new Date(inv.dateEmission).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
        : '—',
    }
  })

  const scoreColor = score
    ? score.scoreGlobal >= 70 ? '#16a34a' : score.scoreGlobal >= 50 ? '#d97706' : '#dc2626'
    : '#94a3b8'

  /* ── Status badge helper ── */
  function StatusBadge({ s }: { s: string }) {
    const map: Record<string, { bg: string; color: string; label: string }> = {
      payée:     { bg: '#dcfce7', color: '#16a34a', label: 'Payée'     },
      partielle: { bg: '#fef9c3', color: '#d97706', label: 'Partielle' },
      impayée:   { bg: '#fee2e2', color: '#dc2626', label: 'Impayée'   },
    }
    const v = map[s] ?? map.impayée
    return (
      <span style={{ padding: '2px 9px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: v.bg, color: v.color, whiteSpace: 'nowrap' }}>
        {v.label}
      </span>
    )
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .db-top  { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
        .db-mid  { display:grid; grid-template-columns:1fr; gap:16px; }
        .db-bot  { display:grid; grid-template-columns:1fr; gap:16px; }
        @media(min-width:768px)  { .db-top { grid-template-columns:repeat(2,1fr); } }
        @media(min-width:1200px) { .db-top { grid-template-columns:repeat(4,1fr); } }
        @media(min-width:1024px) { .db-mid { grid-template-columns:2fr 3fr; } .db-bot { grid-template-columns:1fr 1fr; } }
        .db-card { background:#fff; border-radius:16px; box-shadow:0 1px 3px rgba(0,0,0,.04), 0 6px 20px rgba(0,0,0,.04); }
        .kpi-wrap:hover { box-shadow:0 4px 20px rgba(0,0,0,.09); transform:translateY(-1px); }
        .kpi-wrap { transition:box-shadow 0.2s, transform 0.2s; }
        .inv-row:hover td { background:#f8fafc; }
        .dash-link { display:inline-flex; align-items:center; gap:4px; font-size:12px; font-weight:600; color:var(--color-primary); text-decoration:none; }
        .dash-link:hover { text-decoration:underline; }
        @media(max-width:640px) {
          .db-action-btn-secondary { display:none !important; }
        }
      `}</style>

      <main style={{ flex: 1, padding: 'clamp(12px,3vw,20px) clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1440px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
        {/* ── Greeting + actions row ────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>
              {firstName ? `Bonjour, ${firstName} !` : companyName}
            </h1>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {companyName}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Période"
              style={{ padding: '7px 10px', borderRadius: '10px', fontSize: '12px', border: '1px solid #e2e8f0', background: '#fff', color: '#334155', outline: 'none', cursor: 'pointer' }}>
              <option value="month">Ce mois</option>
              <option value="quarter">Ce trimestre</option>
              <option value="year">Cette année</option>
            </select>
            <a href="/erp/quotes/new" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, background: 'var(--color-primary)', color: '#fff', textDecoration: 'none', whiteSpace: 'nowrap' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau devis
            </a>
            <a href="/erp/invoices/new" className="db-action-btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 16px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, background: '#f1f5f9', color: '#334155', border: '1px solid #e2e8f0', textDecoration: 'none', whiteSpace: 'nowrap' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Facture
            </a>
          </div>
        </div>

        {isLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: '#94a3b8', fontSize: '14px' }}>Chargement…</div>
        ) : (
          <>
            {/* ── KPI row (like the Dribbble top strip) ────────────────────── */}
            <div className="db-top">
              <KpiStrip label="Factures en attente" value={String(impayesCount)} icon={<IcoInvoice />} iconBg="#fff0f0" iconColor="#f87171" />
              <KpiStrip label="Nouveaux clients"    value={String(nouveauxClients)} icon={<IcoClients />} iconBg="#f0f9ff" iconColor="#38bdf8" />
              <KpiStrip label="Alertes de stock"    value={String(alertesStock)}  icon={<IcoAlert />}   iconBg="#fffbeb" iconColor="#f59e0b" />
              <KpiStrip label="Ruptures de stock"   value={String(rupturesStock)} icon={<IcoBox />}     iconBg="#fdf4ff" iconColor="#c084fc" />
            </div>

            {/* ── Middle : Invoice card + Profit line chart ─────────────────── */}
            <div className="db-mid">

              {/* Invoice summary card (left — like the donut card) */}
              <div className="db-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Factures</span>
                  <select value={period} onChange={(e) => setPeriod(e.target.value)}
                    style={{ padding: '4px 8px', borderRadius: '7px', fontSize: '11px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#64748b', outline: 'none', cursor: 'pointer' }}>
                    <option value="month">Mois</option>
                    <option value="quarter">Trimestre</option>
                    <option value="year">Année</option>
                  </select>
                </div>

                {/* Stats + donut side-by-side */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                  {/* Stats left */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>Factures impayées</p>
                      <p style={{ margin: '3px 0 0', fontSize: '26px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{impayesCount}</p>
                    </div>
                    <div>
                      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>Montant en créances</p>
                      <p style={{ margin: '3px 0 0', fontSize: '20px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{fmtShort(creances)} FCFA</p>
                    </div>
                    {isProPlus && score && (
                      <div>
                        <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>Santé financière</p>
                        <p style={{ margin: '3px 0 0', fontSize: '20px', fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{score.scoreGlobal}<span style={{ fontSize: '13px', fontWeight: 500, color: '#94a3b8' }}>/100</span></p>
                      </div>
                    )}
                    {!isProPlus && (
                      <div style={{ padding: '8px 10px', borderRadius: '9px', background: '#f0f9ff', border: '1px dashed #bae6fd' }}>
                        <p style={{ margin: 0, fontSize: '10px', color: '#0ea5e9', fontWeight: 600 }}>Score de santé financière</p>
                        <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b', lineHeight: 1.4 }}>Disponible avec le plan <a href="/settings" style={{ color: 'var(--color-primary)', fontWeight: 700, textDecoration: 'none' }}>Pro</a></p>
                      </div>
                    )}
                  </div>

                  {/* Donut right */}
                  <div style={{ position: 'relative', width: '110px', height: '110px', flexShrink: 0 }}>
                    <ResponsiveContainer width={110} height={110}>
                      <PieChart>
                        <Pie data={donutData} cx="50%" cy="50%" innerRadius={36} outerRadius={52} startAngle={90} endAngle={-270} paddingAngle={2} dataKey="value">
                          {donutData.map((e, i) => <Cell key={i} fill={e.color} strokeWidth={0} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                      <span style={{ fontSize: '17px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{paidPct}%</span>
                      <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 500, marginTop: '1px' }}>payées</span>
                    </div>
                  </div>
                </div>

                {/* Donut legend */}
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {donutData.map((e) => (
                    <div key={e.name} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: e.color, flexShrink: 0 }} />
                      <span style={{ fontSize: '11px', color: '#64748b' }}>{e.name}</span>
                    </div>
                  ))}
                </div>

                {/* CTA row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                  <div>
                    <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>Total factures</p>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
                      <span style={{ fontSize: '20px', fontWeight: 800, color: '#1e293b' }}>{totalInv - 1 > 0 ? totalInv : '—'}</span>
                      {unpaidPct > 0 && <span style={{ fontSize: '11px', fontWeight: 700, color: '#f87171', background: '#fff0f0', padding: '1px 6px', borderRadius: '100px' }}>+{unpaidPct}% impayé</span>}
                    </div>
                  </div>
                  <a href="/erp/invoices" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, background: '#f0f9ff', color: '#38bdf8', textDecoration: 'none' }}>
                    <IcoCart /> Voir les factures
                  </a>
                </div>
              </div>

              {/* Total Profit — line chart (right) */}
              <div className="db-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>CA mensuel</span>
                    <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>Chiffre d'affaires sur 7 mois</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontSize: '24px', fontWeight: 800, color: '#1e293b' }}>{fmtShort(caMois)}</span>
                    <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>FCFA ce mois</span>
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={caLineData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={true} />
                    <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmtShort} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip
                      formatter={(v: unknown) => [fmt(v as number), 'CA']}
                      contentStyle={{ fontSize: 12, borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,.06)' }}
                      cursor={{ stroke: '#e2e8f0', strokeWidth: 1, strokeDasharray: '4 2' }}
                    />
                    <Line
                      type="monotone" dataKey="ca"
                      stroke="var(--color-primary)" strokeWidth={2.5}
                      dot={{ r: 5, fill: '#fff', stroke: 'var(--color-primary)', strokeWidth: 2.5 }}
                      activeDot={{ r: 7, fill: 'var(--color-primary)', stroke: '#fff', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>

                <div style={{ display: 'flex', gap: '24px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                  <div>
                    <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>CA annuel</p>
                    <p style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>{fmtShort(ca)} FCFA</p>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>Clients actifs</p>
                    <p style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>{nouveauxClients}</p>
                  </div>
                  {isProPlus && score && (
                    <div>
                      <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>Santé financière</p>
                      <p style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 700, color: scoreColor }}>{score.scoreGlobal}/100</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── Bottom row : Top Products + PO/Stock ──────────────────────── */}
            <div className="db-bot">

              {/* Top Products table */}
              <div className="db-card" style={{ padding: '24px', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                  <div>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Top produits</span>
                    <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>Meilleurs ventes de la période</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <select value={period} onChange={(e) => setPeriod(e.target.value)}
                      style={{ padding: '4px 8px', borderRadius: '7px', fontSize: '11px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#64748b', outline: 'none', cursor: 'pointer' }}>
                      <option value="month">Mois</option>
                      <option value="year">Année</option>
                    </select>
                  </div>
                </div>
                {topVentes.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '120px', fontSize: '13px', color: '#94a3b8' }}>
                    Aucune vente sur la période
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr>
                          {['#', 'Produit', 'Qté vendue', 'CA', ''].map((h, i) => (
                            <th key={i} style={{ textAlign: 'left', padding: '0 10px 10px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap', borderBottom: '1px solid #f1f5f9' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {topVentes.slice(0, 6).map((p, i) => {
                          const max = topVentes[0].ca || 1
                          const pct = Math.round((p.ca / max) * 100)
                          return (
                            <tr key={p.productId} className="inv-row">
                              <td style={{ padding: '10px 10px' }}>
                                <span style={{ width: '22px', height: '22px', borderRadius: '7px', background: i === 0 ? 'var(--color-primary)' : '#f1f5f9', color: i === 0 ? '#fff' : '#94a3b8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 800 }}>
                                  {i + 1}
                                </span>
                              </td>
                              <td style={{ padding: '10px 10px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'var(--color-primary-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', flexShrink: 0 }}>
                                    {p.nom[0]?.toUpperCase()}
                                  </div>
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px', fontWeight: 500, color: '#1e293b' }}>{p.nom}</span>
                                </div>
                              </td>
                              <td style={{ padding: '10px 10px', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>{p.quantiteVendue}</td>
                              <td style={{ padding: '10px 10px', fontWeight: 700, color: '#1e293b', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtShort(p.ca)} FCFA</td>
                              <td style={{ padding: '10px 10px', minWidth: '80px' }}>
                                <div style={{ height: '5px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                                  <div style={{ height: '100%', borderRadius: '100px', background: i === 0 ? 'var(--color-primary)' : '#38bdf8', width: `${pct}%`, opacity: 0.7 + (i === 0 ? 0.3 : 0) }} />
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* PO Order / Recent invoices + Stock alerts */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                {/* Recent invoices */}
                <div className="db-card" style={{ padding: '22px', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <div>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Factures récentes</span>
                      <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>Dernières émises</p>
                    </div>
                    <a href="/erp/invoices" className="dash-link">Toutes <IcoArrow /></a>
                  </div>
                  {recentInv.length === 0 ? (
                    <p style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center', padding: '20px 0' }}>Aucune facture</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                      {recentInv.map((inv) => (
                        <a key={inv.id} href={`/erp/invoices/${inv.id}`} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 6px', borderRadius: '8px', textDecoration: 'none', transition: 'background 0.12s' }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                          <div style={{ width: '32px', height: '32px', borderRadius: '9px', background: 'var(--color-primary-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', flexShrink: 0 }}>
                            {inv.client[0]?.toUpperCase() ?? '?'}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: '12px', fontWeight: 600, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.client}</p>
                            <p style={{ margin: '1px 0 0', fontSize: '10px', color: '#94a3b8' }}>{inv.numero} · {inv.date}</p>
                          </div>
                          {inv.statut === 'impayée' || inv.statut === 'partielle' ? (
                            <button
                              onClick={(e) => { e.preventDefault(); window.location.href = `/erp/invoices/${inv.id}?pay=1` }}
                              style={{ padding: '5px 10px', borderRadius: '7px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '10px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}>
                              Payer
                            </button>
                          ) : (
                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: '#1e293b', fontVariantNumeric: 'tabular-nums' }}>{fmtShort(inv.montant)}</p>
                              <StatusBadge s={inv.statut} />
                            </div>
                          )}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Stock alerts */}
                {stockItems.length > 0 && (
                  <div className="db-card" style={{ padding: '22px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Alertes stock</span>
                      <a href="/stock" className="dash-link">Stock <IcoArrow /></a>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {stockItems.map((item, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '9px', background: item.rupture ? '#fff0f0' : item.alerte ? '#fffbeb' : '#f8fafc' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.rupture ? '#f87171' : item.alerte ? '#fbbf24' : '#86efac', flexShrink: 0 }} />
                            <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.nom}</span>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: item.rupture ? '#dc2626' : item.alerte ? '#d97706' : '#16a34a', flexShrink: 0 }}>
                            {item.rupture ? 'Rupture' : item.alerte ? `${item.qte} restant${item.qte > 1 ? 's' : ''}` : `x${item.qte}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Trésorerie prévisionnelle — teaser pour plans non-Pro */}
            {!isProPlus && (
              <div className="db-card" style={{ padding: '24px', display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap', background: 'linear-gradient(135deg,#f8fafc 0%,#f0f9ff 100%)', border: '1.5px dashed #bae6fd', boxShadow: 'none' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Trésorerie prévisionnelle & Santé financière</span>
                    <span style={{ padding: '2px 9px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#dbeafe', color: '#1d4ed8' }}>Pro</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
                    Anticipez vos flux de trésorerie sur 4 semaines et suivez le score de santé financière de votre entreprise.
                  </p>
                </div>
                <a href="/settings" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, background: 'var(--color-primary)', color: '#fff', textDecoration: 'none', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                  Passer au plan Pro
                </a>
              </div>
            )}

            {/* Trésorerie prévisionnelle (Pro+) */}
            {isProPlus && tresorerie && (
              <div className="db-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <div>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Trésorerie prévisionnelle</span>
                    <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8' }}>4 prochaines semaines</p>
                  </div>
                  <Link to="/profitability/tresorerie" className="dash-link">
                    Voir détail
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                  </Link>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px,1fr))', gap: '10px', marginBottom: '14px' }}>
                  {[
                    { label: 'Créances', value: tresorerie.totalCreances, color: '#16a34a', bg: '#dcfce7' },
                    { label: 'Dettes frs.', value: tresorerie.totalDettesFournisseurs, color: '#dc2626', bg: '#fee2e2' },
                    { label: 'Flux net', value: tresorerie.totalCreances - tresorerie.totalDettesFournisseurs, color: tresorerie.totalCreances >= tresorerie.totalDettesFournisseurs ? '#2563eb' : '#ea580c', bg: tresorerie.totalCreances >= tresorerie.totalDettesFournisseurs ? '#eff6ff' : '#fff7ed' },
                  ].map(({ label, value, color, bg }) => (
                    <div key={label} style={{ padding: '10px 14px', borderRadius: '10px', background: bg, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <span style={{ fontSize: '10px', fontWeight: 600, color: color, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</span>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: '#1e293b', fontVariantNumeric: 'tabular-nums' }}>
                        {Math.abs(value) >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)} M` : Math.abs(value) >= 1_000 ? `${Math.round(value / 1_000)} k` : String(Math.round(value))} F
                      </span>
                    </div>
                  ))}
                </div>
                {tresorerie.semaines?.slice(1, 5).map((s: any, i: number) => {
                  const max = Math.max(...(tresorerie.semaines ?? []).map((x: any) => Math.max(x.encaissementsPrevus, x.decaissementsPrevus, 1)))
                  const encPct = Math.round((s.encaissementsPrevus / max) * 100)
                  const decPct = Math.round((s.decaissementsPrevus / max) * 100)
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '5px 0' }}>
                      <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 500, width: '48px', flexShrink: 0 }}>Sem. {i + 1}</span>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ height: '5px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                          <div style={{ height: '100%', background: '#86efac', borderRadius: '100px', width: `${encPct}%` }} />
                        </div>
                        <div style={{ height: '5px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                          <div style={{ height: '100%', background: '#fca5a5', borderRadius: '100px', width: `${decPct}%` }} />
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: s.soldeProjete < 0 ? '#dc2626' : '#16a34a', width: '52px', textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                        {s.soldeProjete < 0 ? '-' : '+'}{Math.abs(s.soldeProjete) >= 1000 ? `${Math.round(Math.abs(s.soldeProjete) / 1000)}k` : Math.round(Math.abs(s.soldeProjete))}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Business : par site */}
            {isBusiness && dash?.parSite && dash.parSite.length > 0 && (
              <div className="db-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>CA par site</span>
                  <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#ede9fe', color: '#7c3aed' }}>Business</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: '10px' }}>
                  {dash.parSite.map((s) => (
                    <div key={s.site} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>{s.site}</span>
                      <strong style={{ fontSize: '13px', fontVariantNumeric: 'tabular-nums', color: '#1e293b' }}>{fmtShort(s.ca)} FCFA</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

/* ── KPI strip card ─────────────────────────────────────────────────────────── */
function KpiStrip({ label, value, icon, iconBg, iconColor }: { label: string; value: string; icon: React.ReactNode; iconBg: string; iconColor: string }) {
  return (
    <div className="db-card kpi-wrap" style={{ padding: 'clamp(12px,2.5vw,18px) clamp(12px,2.5vw,20px)', display: 'flex', alignItems: 'center', gap: 'clamp(8px,2vw,14px)' }}>
      <div style={{ width: 'clamp(36px,8vw,44px)', height: 'clamp(36px,8vw,44px)', borderRadius: '12px', background: iconBg, color: iconColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8', fontWeight: 500, lineHeight: 1.3 }}>{label}</p>
        <p style={{ margin: '4px 0 0', fontSize: 'clamp(20px,5vw,28px)', fontWeight: 800, color: '#1e293b', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{value}</p>
      </div>
    </div>
  )
}
