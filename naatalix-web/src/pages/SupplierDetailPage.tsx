import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { suppliersApi } from '@/lib/api'
import type { PurchaseOrder, Contact } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

type TabId = 'statement' | 'info' | 'contacts' | 'products' | 'orders'

const TAB_ICONS: Record<TabId, React.ReactElement> = {
  statement: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  info:       <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>,
  contacts:   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  products:   <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>,
  orders:     <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'statement', label: 'Relevé' },
  { id: 'info',      label: 'Infos' },
  { id: 'contacts',  label: 'Contacts' },
  { id: 'products',  label: 'Produits' },
  { id: 'orders',    label: 'Commandes' },
]

const EMPTY_CONTACT: Partial<Contact> = { nom: '', prenom: '', poste: '', telephone: '', email: '' }

const ORDER_STATUS: Record<PurchaseOrder['statut'], { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon',  bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',    bg: '#eff6ff', color: '#3b82f6' },
  confirmee: { label: 'Confirmée',  bg: '#fef9c3', color: '#d97706' },
  recue:     { label: 'Reçue',      bg: '#dcfce7', color: '#16a34a' },
  annulee:   { label: 'Annulée',    bg: '#fee2e2', color: '#ef4444' },
}

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

const monthLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })

function buildMonthlyData(commandes: PurchaseOrder[]) {
  const map: Record<string, number> = {}
  commandes.forEach((c) => {
    const k = monthLabel(c.dateCommande)
    map[k] = (map[k] ?? 0) + c.totalTTC
  })
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([mois, total]) => ({ mois, total }))
}

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()
  const qc = useQueryClient()
  const numId = Number(id)
  const [tab, setTab] = useState<TabId>('statement')

  const [showContactModal, setShowContactModal] = useState(false)
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [contactForm, setContactForm] = useState<Partial<Contact>>(EMPTY_CONTACT)

  const { data: supplier, isLoading: loadingSupplier } = useQuery({
    queryKey: ['supplier', id],
    queryFn: () => suppliersApi.get(numId).then((r) => r.data),
    enabled: !!id,
  })
  const { data: statement, isLoading: loadingStatement } = useQuery({
    queryKey: ['supplier-statement', id],
    queryFn: () => suppliersApi.getStatement(numId).then((r) => r.data),
    enabled: !!id,
  })
  const { data: contactsData } = useQuery({
    queryKey: ['supplier-contacts', id],
    queryFn: () => suppliersApi.listContacts(numId).then((r) => r.data),
    enabled: !!id && tab === 'contacts',
  })

  const invalidateContacts = () => qc.invalidateQueries({ queryKey: ['supplier-contacts', id] })
  const closeContactModal = () => { setShowContactModal(false); setEditingContact(null) }

  const createContactMutation = useMutation({
    mutationFn: (data: Partial<Contact>) => suppliersApi.createContact(numId, data),
    onSuccess: () => { invalidateContacts(); closeContactModal() },
  })
  const updateContactMutation = useMutation({
    mutationFn: ({ contactId, data }: { contactId: number; data: Partial<Contact> }) =>
      suppliersApi.updateContact(contactId, data),
    onSuccess: () => { invalidateContacts(); closeContactModal() },
  })
  const deleteContactMutation = useMutation({
    mutationFn: (contactId: number) => suppliersApi.deleteContact(contactId),
    onSuccess: invalidateContacts,
  })

  const openAddContact = () => { setEditingContact(null); setContactForm(EMPTY_CONTACT); setShowContactModal(true) }
  const openEditContact = (c: Contact) => {
    setEditingContact(c)
    setContactForm({ nom: c.nom, prenom: c.prenom ?? '', poste: c.poste ?? '', telephone: c.telephone ?? '', email: c.email ?? '' })
    setShowContactModal(true)
  }
  const submitContact = () => {
    if (!contactForm.nom?.trim()) return
    if (editingContact) updateContactMutation.mutate({ contactId: editingContact.id, data: contactForm })
    else createContactMutation.mutate(contactForm)
  }
  const contactBusy = createContactMutation.isPending || updateContactMutation.isPending

  if (loadingSupplier) {
    return <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
  }
  if (!supplier) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        <p style={{ fontSize: '14px', fontWeight: 700, color: '#334155' }}>Fournisseur introuvable</p>
        <button onClick={() => navigate('/suppliers')} style={{ fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
          ← Retour aux fournisseurs
        </button>
      </div>
    )
  }

  const commandes     = statement?.commandes ?? []
  const totalAchats   = statement?.totalAchats ?? 0
  const totalPaye     = statement?.totalPaye ?? 0
  const soldeDu       = statement?.soldeDu ?? 0
  const pctPaye       = totalAchats > 0 ? Math.round((totalPaye / totalAchats) * 100) : 0
  const nbCommandes   = commandes.length
  const nbEnCours     = commandes.filter((c) => !['recue', 'annulee'].includes(c.statut)).length
  const monthlyData   = buildMonthlyData(commandes)
  const recentOrders  = [...commandes].sort((a, b) => b.dateCommande.localeCompare(a.dateCommande)).slice(0, 5)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .sd-input, .sd-textarea {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .sd-textarea { resize: vertical; }
        .sd-input:focus, .sd-textarea:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .sd-order-row:hover { background: #f8fafc; cursor: pointer; }
        .sd-order-row { transition: background 0.12s; }
        .sd-tab { transition: all 0.15s; border: none; cursor: pointer; background: none; }
        .sd-header-top { display:flex; align-items:center; gap:12px; margin-bottom:12px; }
        .sd-cta-btn { display:inline-flex; align-items:center; gap:6px; padding:9px 18px; border-radius:10px; border:none; background:var(--color-primary); color:#fff; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; flex-shrink:0; }
        @media(max-width:540px) {
          .sd-header-top { flex-wrap:wrap; }
          .sd-cta-btn { width:100%; justify-content:center; order:3; }
        }
      `}</style>

      {/* Header */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)' }}>
        <div className="sd-header-top">
          <button
            type="button"
            onClick={() => navigate('/suppliers')}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>Achats</span>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
              <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/suppliers')}>Fournisseurs</span>
              <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
              <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{supplier.nom}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>{supplier.nom}</h1>
              <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: supplier.statut === 'actif' ? '#dcfce7' : '#f1f5f9', color: supplier.statut === 'actif' ? '#16a34a' : '#94a3b8' }}>
                {supplier.statut === 'actif' ? 'Actif' : 'Inactif'}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '4px' }}>
              {supplier.adresse && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#64748b' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                  {supplier.adresse}
                </span>
              )}
              {supplier.telephone && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#64748b' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  {supplier.telephone}
                </span>
              )}
              {supplier.email && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#64748b' }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  {supplier.email}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => navigate(`/purchase-orders/new?supplierId=${supplier.id}`)}
            className="sd-cta-btn">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Bon de commande
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '2px', overflowX: 'auto', paddingBottom: '1px' }}>
          {TABS.map((t) => (
            <button key={t.id} className="sd-tab"
              onClick={() => setTab(t.id)}
              style={{ padding: '7px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, color: tab === t.id ? 'var(--color-primary)' : '#64748b', background: tab === t.id ? 'color-mix(in srgb, var(--color-primary) 10%, transparent)' : 'transparent', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              {TAB_ICONS[t.id]}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {/* ── RELEVÉ ── */}
        {tab === 'statement' && (
          <>
            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: '12px' }}>
              {[
                { label: 'Total commandé', value: loadingStatement ? '…' : fmtFCFA(totalAchats), small: true, bg: '#f0f4ff', color: '#5f5ba4',
                  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg> },
                { label: 'Total payé',     value: loadingStatement ? '…' : fmtFCFA(totalPaye),   small: true, bg: '#dcfce7', color: '#16a34a',
                  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> },
                { label: 'Solde dû',       value: loadingStatement ? '…' : fmtFCFA(soldeDu),     small: true, bg: soldeDu > 0 ? '#fee2e2' : '#f1f5f9', color: soldeDu > 0 ? '#ef4444' : '#94a3b8',
                  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
                { label: 'Commandes',      value: String(nbCommandes), small: false, bg: '#fef9c3', color: '#d97706', sub: nbEnCours > 0 ? `${nbEnCours} en cours` : undefined,
                  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> },
              ].map((s) => (
                <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>
                    {s.icon}
                  </div>
                  <p style={{ margin: 0, fontSize: s.small ? '13px' : '22px', fontWeight: 800, color: s.color, lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</p>
                  <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
                  {s.sub && <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#d97706', fontWeight: 600 }}>{s.sub}</p>}
                </div>
              ))}
            </div>

            {/* Progress bar */}
            {totalAchats > 0 && (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Taux de paiement</span>
                  <span style={{ fontSize: '14px', fontWeight: 800, color: '#1e293b' }}>{pctPaye}%</span>
                </div>
                <div style={{ height: '8px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                  <div style={{ height: '100%', borderRadius: '100px', width: `${pctPaye}%`, background: pctPaye >= 80 ? '#16a34a' : pctPaye >= 40 ? '#d97706' : '#ef4444', transition: 'width 0.5s' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{fmtFCFA(totalPaye)} payé</span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{fmtFCFA(soldeDu)} restant</span>
                </div>
              </div>
            )}

            {/* Chart */}
            {monthlyData.length > 1 && (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                <h2 style={{ margin: '0 0 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Achats par mois (FCFA TTC)</h2>
                <div style={{ height: '180px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                      <XAxis dataKey="mois" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false}
                        tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} width={36} />
                      <Tooltip formatter={(v: unknown) => [fmtFCFA(v as number), 'Total TTC']}
                        contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e9edf5' }} />
                      <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                        {monthlyData.map((_, i) => (
                          <Cell key={i} fill={i === monthlyData.length - 1 ? '#5b5ea6' : '#a5b4fc'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Recent orders */}
            {recentOrders.length > 0 && (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #e9edf5' }}>
                  <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Commandes récentes</h2>
                  <button onClick={() => setTab('orders')} style={{ fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>Voir toutes →</button>
                </div>
                <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                  <tbody>
                    {recentOrders.map((order) => {
                      const badge = ORDER_STATUS[order.statut] ?? { label: order.statut, bg: '#f1f5f9', color: '#94a3b8' }
                      const overdue = order.dateEcheance && order.soldeRestant > 0 && new Date(order.dateEcheance) < new Date()
                      return (
                        <tr key={order.id} className="sd-order-row" onClick={() => navigate(`/purchase-orders/${order.id}`)}>
                          <td style={{ padding: '11px 20px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                              <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{order.numero}</span>
                              <span style={{ padding: '3px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                              {overdue && <span style={{ padding: '3px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#ef4444' }}>En retard</span>}
                            </div>
                          </td>
                          <td style={{ padding: '11px 20px', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{fmtDate(order.dateCommande)}</td>
                          <td style={{ padding: '11px 20px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmtFCFA(order.totalTTC)}</td>
                          {order.soldeRestant > 0 && (
                            <td style={{ padding: '11px 20px', textAlign: 'right', fontSize: '12px', color: '#ef4444', fontWeight: 600, whiteSpace: 'nowrap' }}>dû {fmtFCFA(order.soldeRestant)}</td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                </div>
              </div>
            )}

            {!loadingStatement && commandes.length === 0 && (
              <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '48px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>Aucune commande pour ce fournisseur.</p>
              </div>
            )}
          </>
        )}

        {/* ── INFOS ── */}
        {tab === 'info' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: '16px' }}>
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <h2 style={{ margin: '0 0 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Coordonnées</h2>
              <dl style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {supplier.telephone && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Téléphone</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}><a href={`tel:${supplier.telephone}`} style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>{supplier.telephone}</a></dd>
                  </div>
                )}
                {supplier.email && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Email</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}><a href={`mailto:${supplier.email}`} style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>{supplier.email}</a></dd>
                  </div>
                )}
                {supplier.adresse && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Adresse</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', color: '#475569' }}>{supplier.adresse}</dd>
                  </div>
                )}
              </dl>
            </div>
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <h2 style={{ margin: '0 0 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Infos légales & Conditions</h2>
              <dl style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {supplier.ninea && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>NINEA</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', fontFamily: 'monospace', fontWeight: 700, color: '#1e293b' }}>{supplier.ninea}</dd>
                  </div>
                )}
                <div>
                  <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Fournisseur depuis</dt>
                  <dd style={{ margin: '3px 0 0', fontSize: '13px', color: '#475569' }}>{fmtDate(supplier.createdAt)}</dd>
                </div>
                {supplier.conditionsPaiement && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Conditions de paiement</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', color: '#475569' }}>{supplier.conditionsPaiement}</dd>
                  </div>
                )}
                {supplier.notes && (
                  <div>
                    <dt style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 700 }}>Notes</dt>
                    <dd style={{ margin: '3px 0 0', fontSize: '13px', color: '#475569', whiteSpace: 'pre-line' }}>{supplier.notes}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        )}

        {/* ── CONTACTS ── */}
        {tab === 'contacts' && (
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Contacts ({(contactsData ?? []).length})</h2>
              {canWriteStock && (
                <button onClick={openAddContact} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Ajouter
                </button>
              )}
            </div>
            {(contactsData ?? []).length === 0 ? (
              <p style={{ textAlign: 'center', fontSize: '13px', color: '#94a3b8', padding: '24px 0' }}>Aucun contact enregistré</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                {(contactsData ?? []).map((ct: Contact, i: number, arr: Contact[]) => (
                  <div key={ct.id} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', padding: '12px 0', borderBottom: i < arr.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{ct.prenom} {ct.nom}</p>
                      {ct.poste && <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#94a3b8' }}>{ct.poste}</p>}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '4px' }}>
                        {ct.email && <a href={`mailto:${ct.email}`} style={{ fontSize: '12px', color: 'var(--color-primary)', textDecoration: 'none' }}>{ct.email}</a>}
                        {ct.telephone && <a href={`tel:${ct.telephone}`} style={{ fontSize: '12px', color: '#64748b', textDecoration: 'none' }}>{ct.telephone}</a>}
                      </div>
                    </div>
                    {canWriteStock && (
                      <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                        <button onClick={() => openEditContact(ct)}
                          style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                          <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
                        </button>
                        <button
                          onClick={() => { if (confirm('Supprimer ce contact ?')) deleteContactMutation.mutate(ct.id) }}
                          disabled={deleteContactMutation.isPending}
                          style={{ width: '28px', height: '28px', borderRadius: '7px', border: '1px solid #fee2e2', background: '#fff5f5', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
                          <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── PRODUITS ── */}
        {tab === 'products' && (
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
            {!(supplier as any).produitsFournis?.length ? (
              <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Aucun produit associé à ce fournisseur.</div>
            ) : (
              <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '500px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                    {['Produit', 'Réf. fournisseur', 'Délai livraison', 'Prix achat HT'].map((h, i) => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: i >= 2 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(supplier as any).produitsFournis.map((sp: any) => (
                    <tr key={sp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '11px 16px', fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{sp.product?.nom ?? '—'}</td>
                      <td style={{ padding: '11px 16px', fontFamily: 'monospace', fontSize: '11px', color: '#94a3b8' }}>{sp.referenceFournisseur ?? '—'}</td>
                      <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '12px', color: '#64748b' }}>{sp.delaiLivraison != null ? `${sp.delaiLivraison}j` : '—'}</td>
                      <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{sp.prixAchat != null ? fmtFCFA(sp.prixAchat) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        )}

        {/* ── COMMANDES ── */}
        {tab === 'orders' && (
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
            {loadingStatement ? (
              <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
            ) : !commandes.length ? (
              <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Aucun bon de commande.</div>
            ) : (
              <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '580px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                    {['N° Bon', 'Date', 'Statut', 'Montant TTC', 'Solde restant'].map((h, i) => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: i >= 3 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...commandes].sort((a, b) => b.dateCommande.localeCompare(a.dateCommande)).map((order) => {
                    const badge = ORDER_STATUS[order.statut] ?? { label: order.statut, bg: '#f1f5f9', color: '#94a3b8' }
                    const overdue = order.dateEcheance && order.soldeRestant > 0 && new Date(order.dateEcheance) < new Date()
                    return (
                      <tr key={order.id} className="sd-order-row" onClick={() => navigate(`/purchase-orders/${order.id}`)}>
                        <td style={{ padding: '11px 16px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>{order.numero}</td>
                        <td style={{ padding: '11px 16px', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{fmtDate(order.dateCommande)}</td>
                        <td style={{ padding: '11px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ padding: '3px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: badge.bg, color: badge.color }}>{badge.label}</span>
                            {overdue && <span style={{ padding: '3px 8px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#ef4444' }}>En retard</span>}
                          </div>
                        </td>
                        <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmtFCFA(order.totalTTC)}</td>
                        <td style={{ padding: '11px 16px', textAlign: 'right', fontSize: '13px', fontWeight: 700, color: order.soldeRestant > 0 ? '#ef4444' : '#16a34a', whiteSpace: 'nowrap' }}>
                          {order.soldeRestant > 0 ? fmtFCFA(order.soldeRestant) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal contact */}
      {showContactModal && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) closeContactModal() }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '20px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 24px 14px', borderBottom: '1px solid #e9edf5' }}>
              <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>{editingContact ? 'Modifier le contact' : 'Ajouter un contact'}</h2>
              <button onClick={closeContactModal}
                style={{ width: '30px', height: '30px', borderRadius: '7px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '15px' }}>
                ×
              </button>
            </div>
            <div style={{ padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Prénom</label>
                  <input type="text" className="sd-input" value={contactForm.prenom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, prenom: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nom *</label>
                  <input type="text" className="sd-input" value={contactForm.nom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, nom: e.target.value }))} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Poste / Fonction</label>
                <input type="text" className="sd-input" value={contactForm.poste ?? ''}
                  onChange={(e) => setContactForm((f) => ({ ...f, poste: e.target.value }))}
                  placeholder="Responsable commercial, Comptable…" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Téléphone</label>
                  <input type="tel" className="sd-input" value={contactForm.telephone ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, telephone: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Email</label>
                  <input type="email" className="sd-input" value={contactForm.email ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', padding: '14px 24px', borderTop: '1px solid #e9edf5' }}>
              <button onClick={closeContactModal}
                style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={submitContact} disabled={contactBusy || !contactForm.nom?.trim()}
                style={{ padding: '9px 22px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: contactBusy || !contactForm.nom?.trim() ? 'not-allowed' : 'pointer', opacity: contactBusy || !contactForm.nom?.trim() ? 0.6 : 1 }}>
                {contactBusy ? 'Enregistrement…' : editingContact ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
