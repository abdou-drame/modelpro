import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft } from '@phosphor-icons/react'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>{title}</h2>
      <div style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: '8px' }}>{children}</div>
    </section>
  )
}

export default function PrivacyPage() {
  const token = useAuthStore((s) => s.token)
  const navigate = useNavigate()

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'var(--font-sans, system-ui, sans-serif)' }}>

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
        <button onClick={() => navigate(token ? '/dashboard' : '/')}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-primary, #6366f1)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
          <ArrowLeft size={14} weight="bold" />
          {token ? 'Retour au dashboard' : "Retour à l'accueil"}
        </button>
      </header>

      {/* Title band */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(24px,3vw,40px) clamp(16px,4vw,48px)' }}>
        <div style={{ maxWidth: '760px', margin: '0 auto' }}>
          <p style={{ margin: '0 0 6px', fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Naatalix by ATAABA</p>
          <h1 style={{ margin: '0 0 6px', fontSize: 'clamp(22px,3vw,30px)', fontWeight: 800, color: '#1e293b', letterSpacing: '-0.4px' }}>
            Politique de confidentialité
          </h1>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Dernière mise à jour : 1er janvier 2026</p>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: '760px', margin: '0 auto', padding: 'clamp(24px,4vw,48px) clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: '32px' }}>

        {/* Intro */}
        <div style={{ padding: '16px 20px', borderRadius: '14px', background: 'color-mix(in srgb, var(--color-primary, #6366f1) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--color-primary, #6366f1) 15%, transparent)', fontSize: '13px', color: '#64748b', lineHeight: 1.65 }}>
          ATAABA SAS (ci-après « ATAABA », « nous ») exploite la plateforme Naatalix, une solution SaaS B2B dédiée à la gestion commerciale des entreprises en Afrique subsaharienne. Cette politique décrit comment nous collectons, utilisons et protégeons vos données personnelles.
        </div>

        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '20px', padding: '28px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', display: 'flex', flexDirection: 'column', gap: '28px' }}>

          <Section title="1. Responsable du traitement">
            <p><strong style={{ color: '#1e293b' }}>ATAABA SAS</strong>, société de droit sénégalais enregistrée au RCCM de Dakar.</p>
            <p>Contact DPO : <span style={{ color: 'var(--color-primary, #6366f1)', fontWeight: 600 }}>privacy@ataaba.com</span></p>
          </Section>

          <Section title="2. Données collectées">
            <p>Dans le cadre de l'utilisation de Naatalix, nous collectons les données suivantes :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li><strong style={{ color: '#1e293b' }}>Données d'identité :</strong> nom, prénom, adresse email professionnelle, numéro de téléphone</li>
              <li><strong style={{ color: '#1e293b' }}>Données d'entreprise :</strong> raison sociale, NINEA, adresse, secteur d'activité</li>
              <li><strong style={{ color: '#1e293b' }}>Données commerciales :</strong> clients, fournisseurs, devis, factures, stocks (données que vous saisissez)</li>
              <li><strong style={{ color: '#1e293b' }}>Données d'utilisation :</strong> logs de connexion, actions réalisées, adresse IP</li>
              <li><strong style={{ color: '#1e293b' }}>Données de paiement :</strong> traitées par notre prestataire Dexpay — nous ne stockons pas vos données de carte bancaire</li>
            </ul>
          </Section>

          <Section title="3. Finalités du traitement">
            <p>Vos données sont utilisées pour :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Fournir et améliorer les services Naatalix</li>
              <li>Gérer votre compte et votre abonnement</li>
              <li>Assurer la sécurité et prévenir la fraude</li>
              <li>Respecter nos obligations légales et réglementaires</li>
              <li>Vous envoyer des communications relatives au service (mises à jour, alertes)</li>
            </ul>
          </Section>

          <Section title="4. Base légale">
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li><strong style={{ color: '#1e293b' }}>Exécution du contrat</strong> (accès au service Naatalix)</li>
              <li><strong style={{ color: '#1e293b' }}>Obligations légales</strong> (conservation des factures)</li>
              <li><strong style={{ color: '#1e293b' }}>Intérêt légitime</strong> (sécurité, amélioration du service)</li>
              <li><strong style={{ color: '#1e293b' }}>Consentement</strong> (communications marketing — révocable à tout moment)</li>
            </ul>
          </Section>

          <Section title="5. Conservation des données">
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li><strong style={{ color: '#1e293b' }}>Données de compte :</strong> durée de l'abonnement + 3 ans après résiliation</li>
              <li><strong style={{ color: '#1e293b' }}>Données commerciales (factures) :</strong> 10 ans (obligation comptable)</li>
              <li><strong style={{ color: '#1e293b' }}>Logs de connexion :</strong> 12 mois</li>
            </ul>
          </Section>

          <Section title="6. Partage des données">
            <p>Nous ne vendons pas vos données. Elles peuvent être transmises à :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li><strong style={{ color: '#1e293b' }}>Dexpay :</strong> traitement des paiements</li>
              <li><strong style={{ color: '#1e293b' }}>Hébergeurs certifiés :</strong> infrastructure cloud (serveurs localisés en Afrique de l'Ouest)</li>
              <li><strong style={{ color: '#1e293b' }}>Autorités compétentes :</strong> sur réquisition légale uniquement</li>
            </ul>
          </Section>

          <Section title="7. Vos droits">
            <p>Conformément à la loi sénégalaise sur la protection des données personnelles (Loi n° 2008-12), vous disposez des droits suivants :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Droit d'accès à vos données</li>
              <li>Droit de rectification</li>
              <li>Droit à l'effacement (« droit à l'oubli »)</li>
              <li>Droit à la portabilité</li>
              <li>Droit d'opposition au traitement</li>
            </ul>
            <p>Pour exercer ces droits, contactez-nous à <span style={{ color: 'var(--color-primary, #6366f1)', fontWeight: 600 }}>privacy@ataaba.com</span>. Nous répondons dans un délai de 30 jours.</p>
          </Section>

          <Section title="8. Sécurité">
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Chiffrement des données en transit (TLS 1.3) et au repos</li>
              <li>Authentification par token JWT avec expiration</li>
              <li>Accès aux données limité au personnel autorisé</li>
              <li>Sauvegardes quotidiennes chiffrées</li>
            </ul>
          </Section>

          <Section title="9. Cookies">
            <p>Naatalix utilise uniquement des cookies strictement nécessaires au fonctionnement du service (session, préférences). Aucun cookie publicitaire ou de tracking tiers n'est utilisé.</p>
          </Section>

          <Section title="10. Modifications">
            <p>Nous pouvons mettre à jour cette politique. En cas de modification substantielle, vous serez notifié par email et/ou via l'interface Naatalix au moins 15 jours avant l'entrée en vigueur.</p>
          </Section>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', fontSize: '11px', color: '#94a3b8' }}>
          <span>© 2026 ATAABA. Tous droits réservés.</span>
          <div style={{ display: 'flex', gap: '16px' }}>
            <Link to="/terms" style={{ color: '#94a3b8', textDecoration: 'none' }}>CGU</Link>
            <Link to="/help" style={{ color: '#94a3b8', textDecoration: 'none' }}>Aide</Link>
            <Link to="/support" style={{ color: '#94a3b8', textDecoration: 'none' }}>Support</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
