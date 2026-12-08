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

export default function TermsPage() {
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
            Conditions générales d'utilisation
          </h1>
          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Version 1.0 — En vigueur depuis le 1er janvier 2026</p>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: '760px', margin: '0 auto', padding: 'clamp(24px,4vw,48px) clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: '32px' }}>

        {/* Intro */}
        <div style={{ padding: '16px 20px', borderRadius: '14px', background: '#fef9c3', border: '1px solid #fde047', fontSize: '13px', color: '#854d0e', lineHeight: 1.65 }}>
          Les présentes Conditions Générales d'Utilisation (« CGU ») régissent l'accès et l'utilisation de la plateforme Naatalix, éditée par ATAABA SAS. En vous inscrivant, vous acceptez ces conditions dans leur intégralité. Veuillez les lire attentivement avant de créer votre compte.
        </div>

        <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '20px', padding: '28px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', display: 'flex', flexDirection: 'column', gap: '28px' }}>

          <Section title="1. Définitions">
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li><strong style={{ color: '#1e293b' }}>« Naatalix »</strong> : la plateforme SaaS B2B de gestion commerciale éditée par ATAABA</li>
              <li><strong style={{ color: '#1e293b' }}>« ATAABA »</strong> : ATAABA SAS, éditeur et opérateur de Naatalix</li>
              <li><strong style={{ color: '#1e293b' }}>« Client »</strong> : toute personne morale ou physique titulaire d'un compte Naatalix</li>
              <li><strong style={{ color: '#1e293b' }}>« Utilisateur »</strong> : toute personne physique accédant à Naatalix pour le compte d'un Client</li>
              <li><strong style={{ color: '#1e293b' }}>« Données »</strong> : l'ensemble des informations saisies, importées ou générées par le Client sur Naatalix</li>
            </ul>
          </Section>

          <Section title="2. Objet du service">
            <p>Naatalix est une solution SaaS B2B qui permet aux entreprises de :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Gérer leurs relations clients et fournisseurs (CRM)</li>
              <li>Créer et suivre leurs documents commerciaux (devis, commandes, factures)</li>
              <li>Gérer leurs stocks et approvisionnements</li>
              <li>Analyser leur activité commerciale et financière</li>
            </ul>
          </Section>

          <Section title="3. Création de compte et accès">
            <p><strong style={{ color: '#1e293b' }}>3.1 Eligibilité.</strong> L'accès à Naatalix est réservé aux entreprises légalement constituées et à leurs représentants habilités.</p>
            <p><strong style={{ color: '#1e293b' }}>3.2 Responsabilité du compte.</strong> Le Client est responsable de la confidentialité de ses identifiants de connexion. Toute action réalisée via un compte est réputée avoir été effectuée par son titulaire.</p>
            <p><strong style={{ color: '#1e293b' }}>3.3 Exactitude des informations.</strong> Le Client s'engage à fournir des informations exactes lors de son inscription et à les maintenir à jour.</p>
          </Section>

          <Section title="4. Abonnements et facturation">
            <p><strong style={{ color: '#1e293b' }}>4.1 Plans disponibles.</strong> Naatalix propose plusieurs formules d'abonnement (Essentiel, Pro, Business) dont les caractéristiques et tarifs sont détaillés dans l'interface de l'application.</p>
            <p><strong style={{ color: '#1e293b' }}>4.2 Paiement.</strong> Les abonnements sont payables d'avance, par mois ou par an. Les paiements sont traités par Dexpay, prestataire de paiement agréé.</p>
            <p><strong style={{ color: '#1e293b' }}>4.3 Renouvellement.</strong> Les abonnements se renouvellent automatiquement sauf résiliation expresse avant la date d'échéance.</p>
            <p><strong style={{ color: '#1e293b' }}>4.4 Remboursements.</strong> Les paiements ne sont pas remboursables sauf disposition légale contraire ou erreur de facturation imputable à ATAABA.</p>
            <p><strong style={{ color: '#1e293b' }}>4.5 Révision tarifaire.</strong> ATAABA se réserve le droit de modifier ses tarifs avec un préavis de 30 jours. Le Client peut résilier sans frais si les nouveaux tarifs ne lui conviennent pas.</p>
          </Section>

          <Section title="5. Utilisation acceptable">
            <p>Le Client s'engage à utiliser Naatalix conformément à la législation en vigueur. Sont notamment interdits :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Toute tentative d'accès non autorisé aux systèmes d'ATAABA</li>
              <li>L'utilisation de Naatalix à des fins illicites ou frauduleuses</li>
              <li>La revente ou la sous-licence du service sans autorisation préalable d'ATAABA</li>
              <li>L'extraction automatisée de données (scraping) sans accord écrit</li>
              <li>L'importation de contenus portant atteinte aux droits de tiers</li>
            </ul>
          </Section>

          <Section title="6. Propriété des données">
            <p>Le Client reste propriétaire de l'ensemble de ses données commerciales saisies dans Naatalix. ATAABA agit en qualité de sous-traitant et s'engage à :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Ne pas utiliser les données du Client à des fins autres que la fourniture du service</li>
              <li>Mettre à disposition un export complet des données sur demande</li>
              <li>Supprimer les données dans un délai de 90 jours après résiliation (sauf obligation légale)</li>
            </ul>
          </Section>

          <Section title="7. Propriété intellectuelle">
            <p>Naatalix, son code source, ses interfaces, sa marque et tous ses éléments sont la propriété exclusive d'ATAABA et sont protégés par le droit de la propriété intellectuelle.</p>
            <p>L'accès au service n'emporte aucune cession de droit de propriété intellectuelle au profit du Client.</p>
          </Section>

          <Section title="8. Disponibilité et maintenance">
            <p><strong style={{ color: '#1e293b' }}>8.1 Disponibilité cible.</strong> ATAABA s'engage à maintenir une disponibilité de 99,5% sur un mois glissant, hors maintenances planifiées.</p>
            <p><strong style={{ color: '#1e293b' }}>8.2 Maintenance.</strong> Les opérations de maintenance programmée sont annoncées au minimum 24 heures à l'avance via l'interface ou par email.</p>
          </Section>

          <Section title="9. Limitation de responsabilité">
            <p>Dans les limites autorisées par la loi, ATAABA ne saurait être tenu responsable :</p>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <li>Des pertes indirectes, manques à gagner ou préjudices immatériels</li>
              <li>Des interruptions de service dues à des événements hors de son contrôle (force majeure)</li>
              <li>Des décisions commerciales prises par le Client sur la base des données Naatalix</li>
            </ul>
            <p>La responsabilité totale d'ATAABA est limitée au montant des abonnements payés sur les 12 derniers mois.</p>
          </Section>

          <Section title="10. Résiliation">
            <p><strong style={{ color: '#1e293b' }}>Par le Client :</strong> à tout moment via les paramètres de compte, avec effet à la fin de la période d'abonnement en cours.</p>
            <p><strong style={{ color: '#1e293b' }}>Par ATAABA :</strong> en cas de violation des présentes CGU, avec préavis de 15 jours (immédiat en cas de fraude avérée).</p>
          </Section>

          <Section title="11. Droit applicable et juridiction">
            <p>Les présentes CGU sont soumises au droit sénégalais. Tout litige sera soumis aux tribunaux compétents de Dakar, après tentative de résolution amiable.</p>
          </Section>

          <Section title="12. Contact">
            <p>Pour toute question relative aux présentes CGU : <span style={{ color: 'var(--color-primary, #6366f1)', fontWeight: 600 }}>legal@ataaba.com</span></p>
            <p>ATAABA SAS — Dakar, Sénégal</p>
          </Section>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', fontSize: '11px', color: '#94a3b8' }}>
          <span>© 2026 ATAABA. Tous droits réservés.</span>
          <div style={{ display: 'flex', gap: '16px' }}>
            <Link to="/privacy" style={{ color: '#94a3b8', textDecoration: 'none' }}>Confidentialité</Link>
            <Link to="/help" style={{ color: '#94a3b8', textDecoration: 'none' }}>Aide</Link>
            <Link to="/support" style={{ color: '#94a3b8', textDecoration: 'none' }}>Support</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
