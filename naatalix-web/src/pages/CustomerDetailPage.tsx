import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { customersApi, tasksApi } from '@/lib/api'
import type { Contact } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const formatFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

type TabId = 'info' | 'contacts' | 'statement'

function IconEdit() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
    </svg>
  )
}

function IconTrash() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
    </svg>
  )
}

const EMPTY_CONTACT: Partial<Contact> = { nom: '', prenom: '', poste: '', telephone: '', email: '' }

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()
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
    enabled: !!numId,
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
    return <div className="flex-1 flex items-center justify-center h-64 text-sm text-on-surface-variant">Chargement…</div>
  }

  if (!customer) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-sm font-semibold">Client introuvable</p>
        <button onClick={() => navigate('/crm/clients')} className="text-xs text-primary hover:underline">← Retour aux clients</button>
      </div>
    )
  }

  const tasks = tasksData?.data ?? []
  const isEntreprise = customer.type === 'entreprise'
  const isClient     = customer.statut === 'client'
  const st           = statement as any
  const contactBusy  = createContactMutation.isPending || updateContactMutation.isPending

  const INVOICE_STATUS: Record<string, { label: string; cls: string }> = {
    brouillon: { label: 'Brouillon', cls: 'bg-surface-container text-on-surface-variant' },
    envoyee:   { label: 'Envoyée',   cls: 'bg-primary-container text-primary' },
    annulee:   { label: 'Annulée',   cls: 'bg-surface-container text-outline' },
  }
  const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
    payee:               { label: 'Payée',               cls: 'bg-success-container text-on-success-container' },
    partiellement_payee: { label: 'Part. payée',          cls: 'bg-warning-container text-on-warning-container' },
    impayee:             { label: 'Impayée',              cls: 'bg-danger-container text-on-danger-container' },
  }

  return (
    <div className="flex-1 flex flex-col min-w-0">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 lg:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => navigate('/crm/clients')} className="text-xs text-primary hover:underline">← Clients</button>
          <span className="text-on-surface-variant text-xs">/</span>
          <h1 className="text-xl font-semibold">{customer.nom}</h1>
          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isClient ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container'}`}>
            {isClient ? 'Client' : 'Prospect'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold">
            {isEntreprise ? 'Entreprise' : 'Particulier'}
          </span>
        </div>
        {!isClient && canWriteCommercial && (
          <button
            onClick={() => { if (confirm(`Convertir ${customer.nom} en client ?`)) convertMutation.mutate() }}
            disabled={convertMutation.isPending}
            className="px-3 py-1.5 rounded bg-success-container text-on-success-container text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            {convertMutation.isPending ? '…' : 'Convertir en client'}
          </button>
        )}
      </header>

      {/* Onglets */}
      <div className="border-b border-outline-variant px-4 lg:px-6 flex gap-1">
        {([
          { id: 'info',      label: 'Informations' },
          { id: 'contacts',  label: 'Contacts' },
          { id: 'statement', label: 'Relevé de compte' },
        ] as { id: TabId; label: string }[]).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <main className="flex-1 p-4 lg:p-6 flex flex-col gap-5 max-w-5xl w-full mx-auto">

        {/* ── CONTACTS ── */}
        {activeTab === 'contacts' && (
          <section className="card p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Contacts ({(contactsData ?? []).length})</h2>
              {canWriteCommercial && (
                <button onClick={openAddContact} className="text-xs text-primary font-medium hover:underline">+ Ajouter</button>
              )}
            </div>
            {(contactsData ?? []).length === 0 ? (
              <p className="text-xs text-on-surface-variant text-center py-6">Aucun contact enregistré</p>
            ) : (
              <ul className="divide-y divide-outline-variant">
                {(contactsData ?? []).map((c: Contact) => (
                  <li key={c.id} className="py-3 flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{c.prenom} {c.nom}</span>
                      {c.poste && <span className="text-xs text-on-surface-variant">{c.poste}</span>}
                      <div className="flex flex-wrap gap-3 mt-0.5">
                        {c.email && <a href={`mailto:${c.email}`} className="text-xs text-primary hover:underline">{c.email}</a>}
                        {c.telephone && <a href={`tel:${c.telephone}`} className="text-xs text-on-surface-variant hover:text-on-surface">{c.telephone}</a>}
                      </div>
                    </div>
                    {canWriteCommercial && (
                      <div className="flex items-center gap-2 mt-0.5">
                        <button onClick={() => openEditContact(c)} className="text-on-surface-variant hover:text-primary"><IconEdit /></button>
                        <button
                          onClick={() => { if (confirm('Supprimer ce contact ?')) deleteContactMutation.mutate(c.id) }}
                          disabled={deleteContactMutation.isPending}
                          className="text-on-surface-variant hover:text-danger-text disabled:opacity-40"
                        >
                          <IconTrash />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* ── RELEVÉ DE COMPTE ── */}
        {activeTab === 'statement' && (
          <>
            {loadingStatement ? (
              <div className="flex-1 flex items-center justify-center h-32 text-sm text-on-surface-variant">Chargement…</div>
            ) : !st ? (
              <div className="card p-10 text-center text-sm text-on-surface-variant">Aucune donnée disponible.</div>
            ) : (
              <>
                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <article className="card p-4 flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Total facturé</span>
                    <p className="text-xl font-bold tabular-nums mt-0.5">{formatFCFA(st.totalFacture ?? st.totalTTC ?? 0)}</p>
                  </article>
                  <article className="card p-4 flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Total encaissé</span>
                    <p className="text-xl font-bold text-success-text tabular-nums mt-0.5">{formatFCFA(st.totalEncaisse ?? st.totalPaye ?? 0)}</p>
                  </article>
                  <article className="card p-4 flex flex-col gap-1 bg-danger-container/40 border border-danger-text/20">
                    <span className="text-[11px] font-medium text-danger-text uppercase tracking-wide">Créances</span>
                    <p className="text-xl font-bold text-danger-text tabular-nums mt-0.5">{formatFCFA(st.creances ?? st.soldeRestant ?? 0)}</p>
                  </article>
                  <article className="card p-4 flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Factures</span>
                    <p className="text-xl font-bold tabular-nums mt-0.5">{(st.factures ?? st.invoices ?? []).length}</p>
                  </article>
                </div>

                {/* Liste des factures */}
                {(st.factures ?? st.invoices ?? []).length > 0 && (
                  <section className="card overflow-hidden">
                    <div className="px-5 py-3 border-b border-outline-variant">
                      <h2 className="text-sm font-semibold">Historique des factures</h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-surface-container-low text-on-surface-variant text-[11px] font-semibold uppercase tracking-wide">
                            <th className="px-5 py-2.5 text-left">Référence</th>
                            <th className="px-4 py-2.5 text-left">Date</th>
                            <th className="px-4 py-2.5 text-left">Statut</th>
                            <th className="px-4 py-2.5 text-right">Montant TTC</th>
                            <th className="px-4 py-2.5 text-right">Solde restant</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-outline-variant">
                          {(st.factures ?? st.invoices ?? []).map((inv: any) => {
                            const sb = INVOICE_STATUS[inv.statut] ?? { label: inv.statut, cls: 'bg-surface-container text-on-surface-variant' }
                            const pb = PAYMENT_STATUS[inv.paymentStatus] ?? null
                            return (
                              <tr
                                key={inv.id}
                                className="hover:bg-surface-container-low/50 cursor-pointer"
                                onClick={() => navigate(`/erp/invoices/${inv.id}`)}
                              >
                                <td className="px-5 py-3 font-mono text-xs font-semibold text-primary">{inv.numero}</td>
                                <td className="px-4 py-3 text-xs text-on-surface-variant">{formatDate(inv.dateEmission ?? inv.createdAt)}</td>
                                <td className="px-4 py-3">
                                  <div className="flex flex-wrap gap-1">
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${sb.cls}`}>{sb.label}</span>
                                    {pb && <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${pb.cls}`}>{pb.label}</span>}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatFCFA(inv.totalTTC ?? 0)}</td>
                                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${(inv.soldeRestant ?? inv.solde ?? 0) > 0 ? 'text-danger-text' : 'text-success-text'}`}>
                                  {(inv.soldeRestant ?? inv.solde ?? 0) > 0 ? formatFCFA(inv.soldeRestant ?? inv.solde) : '—'}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* ── INFORMATIONS ── */}
        {activeTab === 'info' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className="card p-5 flex flex-col gap-4 lg:col-span-2">
                <h2 className="text-sm font-semibold">Informations</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Nom</dt>
                    <dd className="mt-0.5 font-medium">{customer.nom}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Segment</dt>
                    <dd className="mt-0.5">{customer.segment ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Téléphone</dt>
                    <dd className="mt-0.5">
                      {customer.telephone
                        ? <a href={`tel:${customer.telephone}`} className="text-primary hover:underline">{customer.telephone}</a>
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Email</dt>
                    <dd className="mt-0.5">
                      {customer.email
                        ? <a href={`mailto:${customer.email}`} className="text-primary hover:underline">{customer.email}</a>
                        : '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Adresse</dt>
                    <dd className="mt-0.5">{customer.adresse ?? '—'}</dd>
                  </div>
                  {customer.notes && (
                    <div className="sm:col-span-2">
                      <dt className="text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">Notes</dt>
                      <dd className="mt-0.5 text-on-surface-variant whitespace-pre-line">{customer.notes}</dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className="flex flex-col gap-4">
                <article className="card p-4 flex flex-col gap-2">
                  <h3 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide">Fiche</h3>
                  <div className="flex flex-col gap-1.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant text-xs">Depuis</span>
                      <span className="font-medium text-xs">{formatDate(customer.createdAt)}</span>
                    </div>
                    {customer.convertedAt && (
                      <div className="flex justify-between">
                        <span className="text-on-surface-variant text-xs">Converti le</span>
                        <span className="font-medium text-xs">{formatDate(customer.convertedAt)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant text-xs">Type</span>
                      <span className="font-medium text-xs capitalize">{customer.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-on-surface-variant text-xs">Statut</span>
                      <span className={`text-xs font-semibold ${isClient ? 'text-success-text' : 'text-warning-text'}`}>
                        {isClient ? 'Client actif' : 'Prospect'}
                      </span>
                    </div>
                  </div>
                </article>

                <article className="card p-4 flex flex-col gap-2">
                  <h3 className="text-xs font-semibold text-on-surface-variant uppercase tracking-wide">Actions rapides</h3>
                  <div className="flex flex-col gap-1.5">
                    <a href={`/crm/tasks?customerId=${customer.id}`} className="text-xs font-medium text-primary hover:underline">+ Créer une tâche</a>
                    <a href="/erp/quotes/new" className="text-xs font-medium text-primary hover:underline">+ Nouveau devis</a>
                    <button onClick={() => setActiveTab('statement')} className="text-xs font-medium text-primary hover:underline text-left">Voir le relevé →</button>
                  </div>
                </article>
              </section>
            </div>

            {/* Tâches liées */}
            <section className="card p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Tâches & Relances ({tasks.length})</h2>
                <a href="/crm/tasks" className="text-xs text-primary hover:underline">Voir toutes →</a>
              </div>
              {tasks.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-4 text-center">Aucune tâche pour ce client</p>
              ) : (
                <ul className="divide-y divide-outline-variant">
                  {tasks.map((t) => {
                    const overdue = t.statut === 'a_faire' && t.dateEcheance && new Date(t.dateEcheance) < new Date()
                    return (
                      <li key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-medium">{t.titre}</span>
                          {t.dateEcheance && (
                            <span className={`text-xs ${overdue ? 'text-danger-text font-medium' : 'text-on-surface-variant'}`}>
                              Échéance : {formatDate(t.dateEcheance)}{overdue ? ' — En retard' : ''}
                            </span>
                          )}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          t.statut === 'fait'    ? 'bg-success-container text-on-success-container' :
                          t.statut === 'a_faire' ? 'bg-warning-container text-on-warning-container' :
                          'bg-surface-container text-outline'
                        }`}>
                          {t.statut === 'a_faire' ? 'À faire' : t.statut === 'fait' ? 'Fait' : t.statut === 'reporte' ? 'Reporté' : 'Annulé'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      {/* Modal contact */}
      {showContactModal && (
        <div className="modal-backdrop">
          <div className="bg-surface rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-5">
            <h2 className="text-base font-semibold">{editingContact ? 'Modifier le contact' : 'Ajouter un contact'}</h2>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Prénom</label>
                  <input type="text" value={contactForm.prenom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, prenom: e.target.value }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Nom *</label>
                  <input type="text" value={contactForm.nom ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, nom: e.target.value }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-on-surface-variant mb-1">Poste / Fonction</label>
                <input type="text" value={contactForm.poste ?? ''}
                  onChange={(e) => setContactForm((f) => ({ ...f, poste: e.target.value }))}
                  className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary"
                  placeholder="Directeur commercial, Comptable…" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Téléphone</label>
                  <input type="tel" value={contactForm.telephone ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, telephone: e.target.value }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-variant mb-1">Email</label>
                  <input type="email" value={contactForm.email ?? ''}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full border border-outline-variant rounded-lg px-3 py-2 text-sm bg-surface-container-lowest focus:outline-none focus:border-primary" />
                </div>
              </div>
            </div>
            <div className="flex gap-3 justify-end pt-1">
              <button onClick={closeContactModal} className="px-4 py-2 rounded-lg border border-outline-variant text-sm font-medium hover:bg-surface-container-low">Annuler</button>
              <button onClick={submitContact} disabled={contactBusy || !contactForm.nom?.trim()}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium disabled:opacity-60">
                {contactBusy ? 'Enregistrement…' : editingContact ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
