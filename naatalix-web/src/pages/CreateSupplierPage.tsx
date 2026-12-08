import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { suppliersApi } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

export default function CreateSupplierPage() {
  const navigate = useNavigate()
  const { canWriteStock } = usePermissions()

  const [form, setForm] = useState({
    nom: '',
    telephone: '',
    email: '',
    adresse: '',
    conditionsPaiement: '',
    notes: '',
  })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (canWriteStock === false) navigate('/suppliers', { replace: true })
  }, [canWriteStock, navigate])

  const mutation = useMutation({
    mutationFn: () => suppliersApi.create(form),
    onSuccess: (res) => navigate(`/suppliers/${res.data.id}`, { replace: true }),
    onError: (e: any) => setError(e?.response?.data?.message ?? 'Erreur lors de la création'),
  })

  function set(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.nom.trim()) { setError('Le nom est requis'); return }
    setError(null)
    mutation.mutate()
  }

  if (!canWriteStock) return null

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .cs-input, .cs-textarea {
          width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; font-size: 13px; color: #334155; outline: none;
          box-sizing: border-box; font-family: inherit; transition: border-color 0.15s;
        }
        .cs-textarea { resize: vertical; }
        .cs-input:focus, .cs-textarea:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent);
        }
        .cs-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        @media(max-width:500px) { .cs-grid-2 { grid-template-columns: 1fr; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button
          type="button"
          onClick={() => navigate('/suppliers')}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', flexShrink: 0, color: '#64748b' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
          </svg>
        </button>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>Achats</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: '#94a3b8', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => navigate('/suppliers')}>Fournisseurs</span>
            <span style={{ fontSize: '11px', color: '#cbd5e1' }}>/</span>
            <span style={{ fontSize: '11px', color: 'var(--color-primary)', fontWeight: 600 }}>Nouveau</span>
          </div>
          <h1 style={{ margin: 0, fontSize: 'clamp(15px,4vw,20px)', fontWeight: 800, color: '#1e293b', lineHeight: 1.2 }}>Nouveau fournisseur</h1>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nom *</label>
                <input className="cs-input" value={form.nom} onChange={set('nom')} placeholder="Nom du fournisseur" required />
              </div>
              <div className="cs-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Téléphone</label>
                  <input className="cs-input" value={form.telephone} onChange={set('telephone')} placeholder="+221 33 000 00 00" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Email</label>
                  <input type="email" className="cs-input" value={form.email} onChange={set('email')} placeholder="contact@fournisseur.sn" />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Adresse</label>
                <input className="cs-input" value={form.adresse} onChange={set('adresse')} placeholder="Adresse complète" />
              </div>
            </div>
          </div>

          {/* Conditions */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <p style={{ margin: '0 0 14px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Conditions commerciales</p>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Conditions de paiement</label>
              <input className="cs-input" value={form.conditionsPaiement} onChange={set('conditionsPaiement')} placeholder="30 jours net, paiement à la livraison…" />
            </div>
          </div>

          {/* Notes */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '10px' }}>Notes</label>
            <textarea className="cs-textarea" value={form.notes} onChange={set('notes')} rows={3} placeholder="Informations complémentaires, historique…" />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', paddingBottom: '8px' }}>
            <button type="button" onClick={() => navigate('/suppliers')}
              style={{ padding: '10px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
              Annuler
            </button>
            <button type="submit" disabled={mutation.isPending}
              style={{ padding: '10px 24px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: mutation.isPending ? 'not-allowed' : 'pointer', opacity: mutation.isPending ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', gap: '7px', whiteSpace: 'nowrap' }}>
              {mutation.isPending ? 'Création…' : (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Créer le fournisseur
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
