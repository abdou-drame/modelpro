import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import {
  EnvelopeSimple, WhatsappLogo, Globe, Clock, ArrowLeft,
} from '@phosphor-icons/react'

const FAQ = [
  {
    q: 'Comment ajouter un membre à mon équipe ?',
    a: 'Allez dans Paramètres → Équipe, puis cliquez sur "Inviter un membre". Chaque membre reçoit un rôle défini (manager, commercial, finance, stock ou lecture seule).',
  },
  {
    q: 'Comment générer un PDF de devis ou de facture ?',
    a: 'Dans la liste des devis (ou factures), cliquez sur la ligne concernée pour ouvrir le détail, puis utilisez le bouton "Télécharger PDF".',
  },
  {
    q: "Qu'est-ce que le Score de Santé Financière ?",
    a: "C'est un indicateur composite (0–100) calculé à partir de vos données : rentabilité, liquidité, créances, performance du CA, niveau de stock et dettes fournisseurs. Disponible sur les plans Pro et Business.",
  },
  {
    q: 'Comment passer au plan Pro ou Business ?',
    a: 'Dans Paramètres → Abonnement, comparez les plans et contactez notre équipe. Nous activons votre plan directement, sans interruption de service.',
  },
  {
    q: 'Mes données sont-elles sécurisées ?',
    a: "Oui. Chaque entreprise est isolée (architecture multi-tenant) ; vos données ne sont jamais visibles par d'autres clients. Les accès sont protégés par JWT et optionnellement par la vérification 2FA par email.",
  },
  {
    q: 'Comment réinitialiser mon mot de passe ?',
    a: "Sur la page de connexion, cliquez sur « Mot de passe oublié ? ». Saisissez votre email et vous recevrez un lien de réinitialisation valable 1 heure.",
  },
]

export default function SupportPage() {
  const token = useAuthStore((s) => s.token)
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const [openIdx, setOpenIdx] = useState<number | null>(null)

  const backHref = token ? '/dashboard' : '/'

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'var(--font-sans, system-ui, sans-serif)' }}>
      <style>{`
        .sp-contact:hover { border-color: var(--color-primary, #6366f1) !important; transform: translateY(-1px); }
        .sp-faq-btn:hover { background: #f1f5f9; }
      `}</style>

      {/* Header */}
      <header style={{ background: '#fff', borderBottom: '1px solid #e9edf5', padding: '0 clamp(16px,4vw,48px)', height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'var(--color-primary, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
              <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span style={{ fontWeight: 800, fontSize: '15px', color: '#1e293b' }}>Naatalix</span>
        </div>
        <button onClick={() => navigate(backHref)}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-primary, #6366f1)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
          <ArrowLeft size={14} weight="bold" />
          {token ? 'Retour au dashboard' : 'Retour à l\'accueil'}
        </button>
      </header>

      {/* Hero */}
      <div style={{ background: 'linear-gradient(135deg, var(--color-primary, #6366f1) 0%, #818cf8 100%)', padding: 'clamp(32px,5vw,56px) clamp(16px,4vw,48px)', textAlign: 'center' }}>
        <p style={{ margin: '0 0 8px', fontSize: '11px', fontWeight: 700, color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Centre de support</p>
        <h1 style={{ margin: '0 0 12px', fontSize: 'clamp(24px,3vw,36px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.5px' }}>
          Comment pouvons-nous vous aider ?
        </h1>
        <p style={{ margin: 0, fontSize: '14px', color: 'rgba(255,255,255,0.8)' }}>Notre équipe répond sous 24 h (jours ouvrables)</p>
      </div>

      <main style={{ maxWidth: '800px', margin: '0 auto', padding: 'clamp(24px,4vw,48px) clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: '24px' }}>

        {/* Contacts */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '20px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <p style={{ margin: '0 0 16px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Nous contacter</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '12px' }}>
            {[
              {
                Icon: EnvelopeSimple,
                label: 'Email',
                value: 'support@ataaba.sn',
                href: `mailto:support@ataaba.sn?subject=Support Naatalix${user ? ` — ${user.nom}` : ''}`,
                bg: '#ede9fe', color: '#6d28d9',
              },
              {
                Icon: WhatsappLogo,
                label: 'WhatsApp',
                value: '+221 77 000 00 00',
                href: 'https://wa.me/221770000000',
                bg: '#dcfce7', color: '#15803d',
              },
              {
                Icon: Globe,
                label: 'Site web',
                value: 'ataaba.sn',
                href: 'https://ataaba.sn',
                bg: '#dbeafe', color: '#1d4ed8',
              },
            ].map(({ Icon, label, value, href, bg, color }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="sp-contact"
                style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px', borderRadius: '14px', border: '1px solid #e9edf5', background: '#fafafa', textDecoration: 'none', transition: 'border-color 0.15s, transform 0.15s' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={18} color={color} weight="fill" />
                </div>
                <div>
                  <p style={{ margin: '0 0 2px', fontSize: '12px', fontWeight: 600, color: '#94a3b8' }}>{label}</p>
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{value}</p>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Horaires */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '20px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <Clock size={16} color="#94a3b8" />
            <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Horaires de support</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', gap: '10px' }}>
            {[
              { jour: 'Lun – Ven', heure: '08 h 00 – 18 h 00' },
              { jour: 'Samedi', heure: '09 h 00 – 13 h 00' },
              { jour: 'Dimanche', heure: 'Fermé' },
            ].map(({ jour, heure }) => (
              <div key={jour} style={{ padding: '12px 16px', borderRadius: '12px', background: '#f8fafc', border: '1px solid #e9edf5' }}>
                <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 600, color: '#94a3b8' }}>{jour}</p>
                <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: heure === 'Fermé' ? '#94a3b8' : '#1e293b' }}>{heure}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ */}
        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '20px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
          <p style={{ margin: '0 0 16px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>Questions fréquentes</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {FAQ.map(({ q, a }, idx) => (
              <div key={idx} style={{ borderTop: idx === 0 ? 'none' : '1px solid #f1f5f9' }}>
                <button type="button" className="sp-faq-btn"
                  onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
                  style={{ width: '100%', textAlign: 'left', padding: '14px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: 'none', border: 'none', cursor: 'pointer', borderRadius: '8px', transition: 'background 0.12s' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{q}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                    style={{ transform: openIdx === idx ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {openIdx === idx && (
                  <div style={{ paddingBottom: '16px', paddingRight: '28px', fontSize: '13px', color: '#64748b', lineHeight: 1.6 }}>
                    {a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Lien vers aide complète */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderRadius: '14px', border: '1px solid #e9edf5', background: '#fff' }}>
          <div>
            <p style={{ margin: '0 0 3px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Centre d'aide complet</p>
            <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Guides détaillés, tutoriels et FAQ par catégorie</p>
          </div>
          <Link to="/help" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', borderRadius: '10px', background: 'var(--color-primary, #6366f1)', color: '#fff', textDecoration: 'none', fontSize: '12px', fontWeight: 700 }}>
            Voir l'aide →
          </Link>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '16px', borderTop: '1px solid #e9edf5', fontSize: '11px', color: '#94a3b8' }}>
          <span>© 2026 ATAABA. Tous droits réservés.</span>
          <div style={{ display: 'flex', gap: '16px' }}>
            <Link to="/privacy" style={{ color: '#94a3b8', textDecoration: 'none' }}
              onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = '#1e293b')}
              onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = '#94a3b8')}>
              Confidentialité
            </Link>
            <Link to="/terms" style={{ color: '#94a3b8', textDecoration: 'none' }}
              onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = '#1e293b')}
              onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = '#94a3b8')}>
              CGU
            </Link>
            <Link to="/help" style={{ color: '#94a3b8', textDecoration: 'none' }}
              onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = '#1e293b')}
              onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = '#94a3b8')}>
              Aide
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
