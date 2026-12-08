import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { customersApi } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

export default function CreateCustomerPage() {
  const navigate = useNavigate()
  const { canWriteCommercial } = usePermissions()

  const [form, setForm] = useState({
    nom: '',
    telephone: '',
    email: '',
    type: 'entreprise' as 'entreprise' | 'particulier',
    statut: 'prospect' as 'prospect' | 'client',
    segment: '',
    adresse: '',
    notes: '',
  })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (canWriteCommercial === false) navigate('/crm/clients', { replace: true })
  }, [canWriteCommercial])

  const mutation = useMutation({
    mutationFn: () => customersApi.create(form),
    onSuccess: (res) => navigate(`/crm/clients/${res.data.customer.id}`, { replace: true }),
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Erreur lors de la création'),
  })

  function set(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nom.trim()) { setError('Le nom est requis'); return }
    if (!form.telephone.trim()) { setError('Le téléphone est requis'); return }
    setError(null)
    mutation.mutate()
  }

  if (!canWriteCommercial) return null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: '24px' }}>
      <style>{`
        .cc-input, .cc-select, .cc-textarea {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .cc-textarea { resize: vertical; }
        .cc-input:focus, .cc-select:focus, .cc-textarea:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .cc-toggle { border: 1.5px solid #e2e8f0; background: #fff; cursor: pointer; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; color: #64748b; transition: all 0.15s; }
        .cc-toggle.on { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
        .cc-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        @media(max-width:500px) { .cc-grid-2 { grid-template-columns: 1fr; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button
          type="button"
          onClick={() => navigate('/crm/clients')}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>CRM</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/crm/clients')}>Clients</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouveau</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#1e293b', lineHeight: 1.1 }}>Nouveau client / prospect</h1>
        </div>
      </div>

      <div style={{ maxWidth: '640px', width: '100%', margin: '0 auto' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {error && (
            <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fee2e2', border: '1px solid #fca5a5', color: '#b91c1c', fontSize: '13px' }}>
              {error}
            </div>
          )}

          {/* Identité */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Identité</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nom *</label>
                <input className="cc-input" value={form.nom} onChange={set('nom')} placeholder="Nom du client ou de l'entreprise" required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Téléphone *</label>
                <input className="cc-input" value={form.telephone} onChange={set('telephone')} placeholder="+221 77 000 00 00" required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Email</label>
                <input type="email" className="cc-input" value={form.email} onChange={set('email')} placeholder="contact@exemple.sn" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Segment / secteur</label>
                <input className="cc-input" value={form.segment} onChange={set('segment')} placeholder="BTP, Textile, Informatique…" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Adresse</label>
                <input className="cc-input" value={form.adresse} onChange={set('adresse')} placeholder="Adresse complète" />
              </div>
            </div>
          </div>

          {/* Qualification */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Qualification</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Type de contact</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['entreprise', 'particulier'] as const).map((t) => (
                    <button key={t} type="button"
                      className={`cc-toggle${form.type === t ? ' on' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, type: t }))}>
                      {t === 'entreprise' ? 'Entreprise' : 'Particulier'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>Statut commercial</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {(['prospect', 'client'] as const).map((s) => (
                    <button key={s} type="button"
                      className={`cc-toggle${form.statut === s ? ' on' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, statut: s }))}>
                      {s === 'prospect' ? 'Prospect' : 'Client'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>Notes</label>
            <textarea className="cc-textarea" value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={3} placeholder="Informations complémentaires, source du contact…" />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingBottom: '8px' }}>
            <button type="button" onClick={() => navigate('/crm/clients')}
              style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Annuler
            </button>
            <button type="submit" disabled={mutation.isPending}
              style={{ padding: '10px 24px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: mutation.isPending ? 'not-allowed' : 'pointer', opacity: mutation.isPending ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              {mutation.isPending ? 'Création…' : (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Créer le client
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
