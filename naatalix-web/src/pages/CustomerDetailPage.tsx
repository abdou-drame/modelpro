import React, { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { customersApi, tasksApi } from '@/lib/api'
import type { Contact } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

type TabId = 'info' | 'contacts' | 'statement'

const INVOICE_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  brouillon: { label: 'Brouillon', bg: '#f1f5f9', color: '#64748b' },
  envoyee:   { label: 'Envoyée',   bg: '#eff6ff', color: '#3b82f6' },
  annulee:   { label: 'Annulée',   bg: '#f1f5f9', color: '#94a3b8' },
}
const PAYMENT_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  payee:               { label: 'Payée',        bg: '#dcfce7', color: '#16a34a' },
  partiellement_payee: { label: 'Part. payée',  bg: '#fef9c3', color: '#d97706' },
  impayee:             { label: 'Impayée',      bg: '#fee2e2', color: '#ef4444' },
}

const TAB_ICONS: Record<TabId, React.ReactElement> = {
  info: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  ),
  contacts: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
  statement: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  ),
}

const TABS: { id: TabId; label: string }[] = [
  { id: 'info',      label: 'Informations' },
  { id: 'contacts',  label: 'Contacts' },
  { id: 'statement', label: 'Relevé' },
]

const EMPTY_CONTACT: Partial<Contact> = { nom: '', prenom: '', poste: '', telephone: '', email: '' }

function IconEdit() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
  )
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteCommercial, isPro } = usePermissions()
  const qc = useQueryClient()
  const numId = Number(id)
  const [activeTab, setActiveTab] = useState<TabId>('info')

  const [showContactModal, setShowContactModal] = useState(false)
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [contactForm, setContactForm] = useState<Partial<Contact>>(EMPTY_CONTACT)

  const { data: customer, isLoading } = useQuery({
    queryKey: ['customer', numId],
    queryFn: () => customersApi.get(numId).then((r) => r.data),
    enabled: !!numId,
  })

  const { data: tasksData } = useQuery({
    queryKey: ['customer-tasks', numId],
    queryFn: () => tasksApi.list({ customerId: numId, limit: 20 }).then((r) => r.data),
    enabled: !!numId && isPro,
  })

  const { data: contactsData, refetch: refetchContacts } = useQuery({
    queryKey: ['customer-contacts', numId],
    queryFn: () => customersApi.listContacts(numId).then((r) => r.data),
    enabled: !!numId && activeTab === 'contacts',
  })

  const { data: statement, isLoading: loadingStatement } = useQuery({
    queryKey: ['customer-statement', numId],
    queryFn: () => customersApi.getStatement(numId).then((r) => r.data),
    enabled: !!numId && activeTab === 'statement',
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['customer', numId] })
  const invalidateContacts = () => {
    qc.invalidateQueries({ queryKey: ['customer-contacts', numId] })
    refetchContacts()
  }

  const convertMutation = useMutation({
    mutationFn: () => customersApi.convert(numId),
    onSuccess: invalidate,
  })

  const createContactMutation = useMutation({
    mutationFn: (data: Partial<Contact>) => customersApi.createContact(numId, data),
    onSuccess: () => { invalidateContacts(); closeContactModal() },
  })
  const updateContactMutation = useMutation({
    mutationFn: ({ contactId, data }: { contactId: number; data: Partial<Contact> }) =>
      customersApi.updateContact(contactId, data),
    onSuccess: () => { invalidateContacts(); closeContactModal() },
  })
  const deleteContactMutation = useMutation({
    mutationFn: (contactId: number) => customersApi.deleteContact(contactId),
    onSuccess: invalidateContacts,
  })

  const openAddContact = () => {
    setEditingContact(null)
    setContactForm(EMPTY_CONTACT)
    setShowContactModal(true)
  }
  const openEditContact = (c: Contact) => {
    setEditingContact(c)
    setContactForm({ nom: c.nom, prenom: c.prenom ?? '', poste: c.poste ?? '', telephone: c.telephone ?? '', email: c.email ?? '' })
    setShowContactModal(true)
  }
  const closeContactModal = () => { setShowContactModal(false); setEditingContact(null) }
  const submitContact = () => {
    if (!contactForm.nom?.trim()) return
    if (editingContact) {
      updateContactMutation.mutate({ contactId: editingContact.id, data: contactForm })
    } else {
      createContactMutation.mutate(contactForm)
    }
  }

  if (isLoading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '256px', fontSize: '13px', color: '#94a3b8' }}>
        Chargement…
      </div>
    )
  }

  if (!customer) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '256px', gap: '8px' }}>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>Client introuvable</p>
        <button onClick={() => navigate('/crm/clients')} style={{ background: 'none', border: 'none', fontSize: '12px', color: 'var(--color-primary)', cursor: 'pointer', textDecoration: 'underline' }}>
          ← Retour aux clients
        </button>
      </div>
    )
  }

  const tasks = tasksData?.data ?? []
  const isEntreprise = customer.type === 'entreprise'
  const isClient     = customer.statut === 'client'
  const st           = statement as any
  const contactBusy  = createContactMutation.isPending || updateContactMutation.isPending

  const card = { background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)' }}>
      <style>{`
        .cd-tab { display:inline-flex; align-items:center; gap:5px; padding:9px 14px; border:none; background:transparent; cursor:pointer; font-size:12px; font-weight:600; color:#94a3b8; border-bottom:2px solid transparent; transition:all 0.15s; white-space:nowrap; flex-shrink:0; }
        .cd-tab.active { color:var(--color-primary); border-bottom-color:var(--color-primary); }
        .cd-tab:hover:not(.active) { color:#334155; }
        .cd-trow:hover { background:#f8fafc; }
        .cd-trow { transition:background 0.1s; cursor:pointer; }
        .cd-action-btns { display:flex; gap:8px; flex-shrink:0; }
        @media(max-width:540px) { .cd-action-btns { width:100%; order:3; } .cd-action-btns button { flex:1; min-width:0; justify-content:center; } }
        .cd-input, .cd-select { width:100%; padding:9px 12px; border-radius:8px; border:1px solid #e2e8f0; background:#fff; font-size:13px; color:#334155; outline:none; box-sizing:border-box; font-family:inherit; transition:border-color 0.15s; }
        .cd-input:focus, .cd-select:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px color-mix(in srgb,var(--color-primary) 12%,transparent); }
        .cd-quick-action { display:flex; align-items:center; gap:8px; padding:9px 12px; border-radius:10px; font-size:12px; font-weight:600; color:var(--color-primary); background:color-mix(in srgb,var(--color-primary) 6%,transparent); border:none; cursor:pointer; text-decoration:none; transition:background 0.15s; }
        .cd-quick-action:hover { background:color-mix(in srgb,var(--color-primary) 12%,transparent); }
      `}</style>

      {/* Header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(10px,2.5vw,16px) clamp(12px,3vw,24px)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
          <button onClick={() => navigate('/crm/clients')} style={{ background: 'none', border: 'none', fontSize: '11px', color: 'var(--color-primary)', cursor: 'pointer', flexShrink: 0 }}>
            ← Clients
          </button>
          <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
          <h1 style={{ margin: 0, fontSize: 'clamp(14px,4vw,18px)', fontWeight: 800, color: '#1e293b', wordBreak: 'break-word', minWidth: 0 }}>{customer.nom}</h1>
          <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: isClient ? '#dcfce7' : '#fef9c3', color: isClient ? '#16a34a' : '#d97706', flexShrink: 0 }}>
            {isClient ? 'Client' : 'Prospect'}
          </span>
          <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: '#f1f5f9', color: '#64748b', flexShrink: 0 }}>
            {isEntreprise ? 'Entreprise' : 'Particulier'}
          </span>
        </div>
        {!isClient && canWriteCommercial && (
          <div className="cd-action-btns">
            <button
              onClick={() => { if (confirm(`Convertir ${customer.nom} en client ?`)) convertMutation.mutate() }}
              disabled={convertMutation.isPending}
              style={{ padding: '8px 16px', borderRadius: '10px', border: 'none', background: '#dcfce7', color: '#16a34a', fontSize: '12px', fontWeight: 700, cursor: 'pointer', opacity: convertMutation.isPending ? 0.6 : 1, whiteSpace: 'nowrap' }}
            >
              {convertMutation.isPending ? '…' : 'Convertir en client'}
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: '1px solid #e9edf5', padding: '0 clamp(12px,3vw,24px)', display: 'flex', gap: '0px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`cd-tab${activeTab === t.id ? ' active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {TAB_ICONS[t.id]}
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: 'clamp(12px,3vw,24px)', display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '900px', width: '100%', margin: '0 auto' }}>

        {/* ── CONTACTS ── */}
        {activeTab === 'contacts' && (
          <div style={{ ...card, padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>Contacts ({(contactsData ?? []).length})</h2>
              {canWriteCommercial && (
                <button onClick={openAddContact} style={{ background: 'none', border: 'none', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', cursor: 'pointer' }}>
                  + Ajouter
                </button>
              )}
            </div>
            {(contactsData ?? []).length === 0 ? (
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8', textAlign: 'center', padding: '24px 0' }}>Aucun contact enregistré</p>
            ) : (
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0 }}>
                {(contactsData ?? []).map((c: Contact, i: number) => (
                  <li key={c.id} style={{ padding: '12px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{c.prenom} {c.nom}</span>
                      {c.poste && <span style={{ fontSize: '11px', color: '#94a3b8' }}>{c.poste}</span>}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '2px' }}>
                        {c.email && <a href={`mailto:${c.email}`} style={{ fontSize: '11px', color: 'var(--color-primary)', textDecoration: 'none' }}>{c.email}</a>}
                        {c.telephone && <a href={`tel:${c.telephone}`} style={{ fontSize: '11px', color: '#64748b', textDecoration: 'none' }}>{c.telephone}</a>}
                      </div>
                    </div>
                    {canWriteCommercial && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button onClick={() => openEditContact(c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px', display: 'flex' }} title="Modifier">
                          <IconEdit />
                        </button>
                        <button
                          onClick={() => { if (confirm('Supprimer ce contact ?')) deleteContactMutation.mutate(c.id) }}
                          disabled={deleteContactMutation.isPending}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px', display: 'flex', opacity: deleteContactMutation.isPending ? 0.4 : 1 }}
                          title="Supprimer"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* ── RELEVÉ ── */}
        {activeTab === 'statement' && (
          <>
            {loadingStatement ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '128px', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
            ) : !st ? (
              <div style={{ ...card, padding: '40px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Aucune donnée disponible.</div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: '12px' }}>
                  {[
                    { label: 'Total facturé', value: formatFCFA(st.totalFacture ?? st.totalTTC ?? 0), bg: '#f0f4ff', color: '#5f5ba4',
                      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg> },
                    { label: 'Total encaissé', value: formatFCFA(st.totalEncaisse ?? st.totalPaye ?? 0), bg: '#dcfce7', color: '#16a34a',
                      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
                    { label: 'Créances', value: formatFCFA(st.creances ?? st.soldeRestant ?? 0), bg: '#fee2e2', color: '#ef4444',
                      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
                    { label: 'Factures', value: String((st.factures ?? st.invoices ?? []).length), bg: '#f1f5f9', color: '#64748b',
                      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> },
                  ].map((s) => (
                    <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '9px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>
                        {s.icon}
                      </div>
                      <p style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</p>
                      <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
                    </div>
                  ))}
                </div>

                {(st.factures ?? st.invoices ?? []).length > 0 && (
                  <div style={{ ...card, overflow: 'hidden' }}>
                    <div style={{ padding: '12px 20px', borderBottom: '1px solid #e9edf5' }}>
                      <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Historique des factures</h2>
                    </div>
                    <div style={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '520px' }}>
                        <thead>
                          <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                            {['Référence', 'Date', 'Statut', 'Montant TTC', 'Solde restant'].map((h, i) => (
                              <th key={h} style={{ padding: '10px 16px', textAlign: i >= 3 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(st.factures ?? st.invoices ?? []).map((inv: any) => {
                            const sb = INVOICE_STATUS[inv.statut] ?? { label: inv.statut, bg: '#f1f5f9', color: '#64748b' }
                            const pb = PAYMENT_STATUS[inv.paymentStatus] ?? null
                            const solde = inv.soldeRestant ?? inv.solde ?? 0
                            return (
                              <tr key={inv.id} className="cd-trow" onClick={() => navigate(`/erp/invoices/${inv.id}`)}>
                                <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>{inv.numero}</td>
                                <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{formatDate(inv.dateEmission ?? inv.createdAt)}</td>
                                <td style={{ padding: '12px 16px' }}>
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: sb.bg, color: sb.color }}>{sb.label}</span>
                                    {pb && <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: pb.bg, color: pb.color }}>{pb.label}</span>}
                                  </div>
                                </td>
                                <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap' }}>{formatFCFA(inv.totalTTC ?? 0)}</td>
                                <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: 700, color: solde > 0 ? '#ef4444' : '#16a34a', whiteSpace: 'nowrap' }}>
                                  {solde > 0 ? formatFCFA(solde) : '—'}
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
          </>
        )}

        {/* ── INFORMATIONS ── */}
        {activeTab === 'info' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '16px' }}>
              {/* Infos principales */}
              <div style={{ ...card, padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', gridColumn: 'span 1' }}>
                <h2 style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Informations</h2>
                <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
                  <div>
                    <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Nom</dt>
                    <dd style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{customer.nom}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Segment</dt>
                    <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{customer.segment ?? '—'}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Téléphone</dt>
                    <dd style={{ margin: 0, fontSize: '13px' }}>
                      {customer.telephone ? <a href={`tel:${customer.telephone}`} style={{ color: 'var(--color-primary)', textDecoration: 'none' }}>{customer.telephone}</a> : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Email</dt>
                    <dd style={{ margin: 0, fontSize: '12px' }}>
                      {customer.email ? <a href={`mailto:${customer.email}`} style={{ color: 'var(--color-primary)', textDecoration: 'none', wordBreak: 'break-all' }}>{customer.email}</a> : '—'}
                    </dd>
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Adresse</dt>
                    <dd style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{customer.adresse ?? '—'}</dd>
                  </div>
                  {customer.notes && (
                    <div style={{ gridColumn: 'span 2' }}>
                      <dt style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '3px' }}>Notes</dt>
                      <dd style={{ margin: 0, fontSize: '12px', color: '#64748b', whiteSpace: 'pre-line' }}>{customer.notes}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Fiche + Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ ...card, padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Fiche</h3>
                  {[
                    { label: 'Depuis', value: formatDate(customer.createdAt) },
                    ...(customer.convertedAt ? [{ label: 'Converti le', value: formatDate(customer.convertedAt) }] : []),
                    { label: 'Type', value: customer.type },
                    { label: 'Statut', value: isClient ? 'Client actif' : 'Prospect', valueColor: isClient ? '#16a34a' : '#d97706' },
                  ].map((row) => (
                    <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: '#94a3b8' }}>{row.label}</span>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: (row as any).valueColor ?? '#334155', textTransform: 'capitalize' }}>{row.value}</span>
                    </div>
                  ))}
                </div>

                <div style={{ ...card, padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Actions rapides</h3>
                  <Link to={`/crm/tasks?customerId=${customer.id}`} className="cd-quick-action">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Créer une tâche
                  </Link>
                  <Link to="/erp/quotes/new" className="cd-quick-action">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Nouveau devis
                  </Link>
                  <button onClick={() => setActiveTab('statement')} className="cd-quick-action" style={{ textAlign: 'left', width: '100%', boxSizing: 'border-box' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    Voir le relevé
                  </button>
                </div>
              </div>
            </div>

            {/* Tâches */}
            <div style={{ ...card, padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Tâches & Relances ({tasks.length})</h2>
                <Link to="/crm/tasks" style={{ fontSize: '12px', color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 }}>Voir toutes →</Link>
              </div>
              {tasks.length === 0 ? (
                <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8', textAlign: 'center', padding: '16px 0' }}>Aucune tâche pour ce client</p>
              ) : (
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {tasks.map((t, i) => {
                    const overdue = t.statut === 'a_faire' && t.dateEcheance && new Date(t.dateEcheance) < new Date()
                    const taskBadge =
                      t.statut === 'fait'    ? { bg: '#dcfce7', color: '#16a34a', label: 'Fait' } :
                      t.statut === 'a_faire' ? { bg: '#fef9c3', color: '#d97706', label: 'À faire' } :
                      t.statut === 'reporte' ? { bg: '#eff6ff', color: '#3b82f6', label: 'Reporté' } :
                                               { bg: '#f1f5f9', color: '#94a3b8', label: 'Annulé' }
                    return (
                      <li key={t.id} style={{ padding: '10px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderTop: i > 0 ? '1px solid #f1f5f9' : 'none' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{t.titre}</span>
                          {t.dateEcheance && (
                            <span style={{ fontSize: '11px', color: overdue ? '#ef4444' : '#94a3b8', fontWeight: overdue ? 700 : 400 }}>
                              Échéance : {formatDate(t.dateEcheance)}{overdue ? ' — En retard' : ''}
                            </span>
                          )}
                        </div>
                        <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: taskBadge.bg, color: taskBadge.color }}>
                          {taskBadge.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modal contact */}
      {showContactModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.2)', width: '100%', maxWidth: '480px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>
              {editingContact ? 'Modifier le contact' : 'Ajouter un contact'}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Prénom</label>
                  <input className="cd-input" type="text" value={contactForm.prenom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, prenom: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Nom *</label>
                  <input className="cd-input" type="text" value={contactForm.nom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, nom: e.target.value }))} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Poste / Fonction</label>
                <input className="cd-input" type="text" value={contactForm.poste ?? ''}
                  onChange={(e) => setContactForm((f) => ({ ...f, poste: e.target.value }))}
                  placeholder="Directeur commercial, Comptable…" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Téléphone</label>
                  <input className="cd-input" type="tel" value={contactForm.telephone ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, telephone: e.target.value }))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>Email</label>
                  <input className="cd-input" type="email" value={contactForm.email ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))} />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button onClick={closeContactModal}
                style={{ padding: '9px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={submitContact} disabled={contactBusy || !contactForm.nom?.trim()}
                style={{ padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', opacity: (contactBusy || !contactForm.nom?.trim()) ? 0.6 : 1 }}>
                {contactBusy ? 'Enregistrement…' : editingContact ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
