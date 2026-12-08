import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import {
  EnvelopeSimple, ChatCircle, VideoCamera, Books, MagnifyingGlass, ArrowLeft, CaretDown,
} from '@phosphor-icons/react'

type FaqItem = { q: string; a: string }
type FaqCategory = { title: string; items: FaqItem[] }

const FAQ: FaqCategory[] = [
  {
    title: 'Démarrage & Compte',
    items: [
      { q: 'Comment créer mon compte Naatalix ?', a: "Rendez-vous sur naatalix.com, cliquez sur « S'inscrire » et renseignez les informations de votre entreprise. L'activation est immédiate. Un essai gratuit de 14 jours est inclus sans carte bancaire." },
      { q: 'Comment inviter des collaborateurs ?', a: "Dans Paramètres → Équipe, cliquez sur « Inviter un membre ». Saisissez son nom, prénom et téléphone, puis choisissez son rôle (Admin, Commercial, Finance, Stock, Lecture seule)." },
      { q: "J'ai oublié mon mot de passe. Comment le réinitialiser ?", a: "Sur la page de connexion, cliquez sur « Mot de passe oublié ? ». Saisissez votre email et vous recevrez un lien de réinitialisation valable 1 heure." },
      { q: "Comment modifier les informations de mon entreprise ?", a: "Dans Paramètres → Entreprise, vous pouvez mettre à jour le nom, l'adresse, le NINEA, le logo et les informations de contact affichées sur vos documents commerciaux." },
    ],
  },
  {
    title: 'CRM & Clients',
    items: [
      { q: "Comment importer ma liste de clients existante ?", a: "Dans CRM → Clients, cliquez sur « Importer » et téléchargez notre modèle Excel. Remplissez-le avec vos données et importez-le. Naatalix valide automatiquement le format." },
      { q: "Quelle est la différence entre un prospect et un client ?", a: "Un prospect est une opportunité commerciale en cours de qualification — il n'a pas encore passé de commande. Il devient client une fois son premier devis accepté ou sa première commande confirmée." },
      { q: "Comment fonctionne le pipeline commercial ?", a: "Le pipeline est une vue Kanban de vos opportunités. Faites glisser les cartes d'une colonne à l'autre (Qualification → Proposition → Négociation → Gagné/Perdu). Chaque étape peut être personnalisée." },
    ],
  },
  {
    title: 'Devis, Commandes & Factures',
    items: [
      { q: "Comment créer un devis ?", a: "Dans Commercial → Devis, cliquez sur « Nouveau devis ». Sélectionnez le client, ajoutez les lignes de produits/services, définissez les conditions de paiement et enregistrez. Vous pouvez envoyer directement par email." },
      { q: "Comment convertir un devis en facture ?", a: "Sur la page d'un devis accepté, cliquez sur « Convertir en commande », puis sur la commande, cliquez sur « Générer la facture ». Toutes les données sont reprises automatiquement." },
      { q: "Comment télécharger un document en PDF ?", a: "Sur n'importe quelle page de détail (devis, commande, facture), cliquez sur le bouton « PDF » dans la barre d'actions en haut. Le document s'ouvre en PDF avec votre en-tête personnalisé." },
      { q: "Comment suivre les paiements de mes factures ?", a: "Dans le tableau de bord, la section Trésorerie affiche vos encaissements et factures en attente. Vous pouvez marquer une facture comme payée manuellement depuis sa page de détail." },
    ],
  },
  {
    title: 'Stock & Achats',
    items: [
      { q: "Comment gérer les entrées de stock ?", a: "Dans Stock → Mouvements, cliquez sur « Nouveau mouvement » et choisissez le type Entrée. Sélectionnez le produit, la quantité et la référence (bon de livraison ou commande fournisseur)." },
      { q: "Comment configurer des alertes de réapprovisionnement ?", a: "Dans la fiche produit, définissez le « Stock minimum ». Naatalix générera une alerte automatique sur le tableau de bord et par notification quand le stock passe en dessous de ce seuil." },
      { q: "Comment créer un bon de commande fournisseur ?", a: "Dans Achats → Bons de commande, cliquez sur « Nouveau bon ». Sélectionnez le fournisseur dans votre référentiel, ajoutez les produits et leurs quantités, puis confirmez." },
    ],
  },
  {
    title: 'Abonnement & Facturation',
    items: [
      { q: "Quels sont les plans disponibles ?", a: "Naatalix propose 3 plans : Essentiel (15 000 FCFA/mois), Pro (35 000 FCFA/mois) et Business (75 000 FCFA/mois). Chaque plan est disponible avec une réduction de 17% en option annuelle." },
      { q: "Comment changer de plan ?", a: "Dans Paramètres → Abonnement, comparez les plans. Pour une montée en gamme, cliquez sur « Passer au plan X ». Le changement prend effet immédiatement." },
      { q: "Comment résilier mon abonnement ?", a: "Dans Paramètres → Abonnement, cliquez sur « Annuler mon abonnement ». Votre accès reste actif jusqu'à la fin de la période déjà payée. Vos données sont conservées 90 jours après résiliation." },
      { q: "Comment obtenir une facture pour ma comptabilité ?", a: "Vos reçus de paiement sont disponibles dans Paramètres → Abonnement. Chaque reçu Dexpay peut être téléchargé en PDF pour votre comptabilité." },
    ],
  },
]

function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} style={{ borderTop: i === 0 ? 'none' : '1px solid #f1f5f9' }}>
          <button onClick={() => setOpen(open === i ? null : i)}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '14px 0', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{item.q}</span>
            <CaretDown size={14} color="#94a3b8" weight="bold"
              style={{ transform: open === i ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }} />
          </button>
          {open === i && (
            <div style={{ paddingBottom: '14px', paddingRight: '24px', fontSize: '13px', color: '#64748b', lineHeight: 1.65 }}>
              {item.a}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function HelpPage() {
  const token = useAuthStore((s) => s.token)
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState(0)
  const [search, setSearch] = useState('')

  const filteredFaq = search.trim()
    ? FAQ.map((cat) => ({
        ...cat,
        items: cat.items.filter((item) =>
          item.q.toLowerCase().includes(search.toLowerCase()) ||
          item.a.toLowerCase().includes(search.toLowerCase())
        ),
      })).filter((cat) => cat.items.length > 0)
    : FAQ

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: 'var(--font-sans, system-ui, sans-serif)' }}>
      <style>{`
        .hp-cat:hover { background: #f1f5f9 !important; color: #1e293b !important; }
        .hp-contact:hover { border-color: var(--color-primary, #6366f1) !important; }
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
        <button onClick={() => navigate(token ? '/dashboard' : '/')}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--color-primary, #6366f1)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
          <ArrowLeft size={14} weight="bold" />
          {token ? 'Retour au dashboard' : "Retour à l'accueil"}
        </button>
      </header>

      {/* Hero + search */}
      <div style={{ background: '#fff', borderBottom: '1px solid #e9edf5', padding: 'clamp(32px,4vw,48px) clamp(16px,4vw,48px)' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Centre d'aide Naatalix</p>
          <h1 style={{ margin: 0, fontSize: 'clamp(24px,3vw,32px)', fontWeight: 800, color: '#1e293b', letterSpacing: '-0.4px' }}>
            Comment pouvons-nous vous aider ?
          </h1>
          <div style={{ position: 'relative' }}>
            <MagnifyingGlass size={16} color="#94a3b8" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
            <input type="text" placeholder="Rechercher dans l'aide…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '12px 14px 12px 40px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '14px', color: '#1e293b', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--color-primary, #6366f1)')}
              onBlur={(e) => (e.target.style.borderColor = '#e2e8f0')} />
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth: '1024px', margin: '0 auto', padding: 'clamp(24px,4vw,40px) clamp(16px,4vw,24px)', display: 'flex', gap: '24px', alignItems: 'flex-start' }}>

        {/* Sidebar catégories */}
        {!search.trim() && (
          <nav style={{ display: 'none', flexDirection: 'column', gap: '3px', width: '196px', flexShrink: 0, position: 'sticky', top: '80px' }}
            className="hp-nav">
            {FAQ.map((cat, i) => (
              <button key={cat.title} onClick={() => setActiveCategory(i)} className="hp-cat"
                style={{ textAlign: 'left', padding: '9px 12px', borderRadius: '10px', border: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s', background: activeCategory === i ? 'var(--color-primary, #6366f1)' : 'transparent', color: activeCategory === i ? '#fff' : '#64748b' }}>
                {cat.title}
              </button>
            ))}
          </nav>
        )}

        {/* Contenu FAQ */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <style>{`@media(min-width:768px){.hp-nav{display:flex!important;}}`}</style>

          {search.trim() ? (
            filteredFaq.length > 0 ? (
              filteredFaq.map((cat) => (
                <div key={cat.title} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                  <p style={{ margin: '0 0 12px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{cat.title}</p>
                  <FaqAccordion items={cat.items} />
                </div>
              ))
            ) : (
              <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
                <p style={{ margin: '0 0 6px', fontSize: '14px', fontWeight: 700, color: '#475569' }}>Aucun résultat pour « {search} »</p>
                <p style={{ margin: 0, fontSize: '13px' }}>Essayez d'autres mots-clés ou contactez le support.</p>
              </div>
            )
          ) : (
            <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <h2 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>{FAQ[activeCategory].title}</h2>
              <FaqAccordion items={FAQ[activeCategory].items} />
            </div>
          )}

          {/* Contact */}
          <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>Vous n'avez pas trouvé votre réponse ?</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
              {[
                { Icon: EnvelopeSimple, label: 'Email', desc: 'Réponse sous 24h ouvrées', action: 'support@ataaba.sn', href: 'mailto:support@ataaba.sn', bg: '#ede9fe', color: '#6d28d9' },
                { Icon: ChatCircle, label: 'WhatsApp', desc: 'Lun–Ven, 8h–18h GMT', action: '+221 77 000 00 00', href: 'https://wa.me/221770000000', bg: '#dcfce7', color: '#15803d' },
                { Icon: VideoCamera, label: 'Démo guidée', desc: 'Réservez un créneau 30 min', action: 'contact@ataaba.sn', href: 'mailto:contact@ataaba.sn?subject=Démo Naatalix', bg: '#dbeafe', color: '#1d4ed8' },
              ].map(({ Icon, label, desc, action, href, bg, color }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="hp-contact"
                  style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px', borderRadius: '14px', border: '1px solid #e9edf5', background: '#fafafa', textDecoration: 'none', transition: 'border-color 0.15s' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={18} color={color} weight="fill" />
                  </div>
                  <div>
                    <p style={{ margin: '0 0 2px', fontSize: '12px', fontWeight: 700, color: '#1e293b' }}>{label}</p>
                    <p style={{ margin: '0 0 4px', fontSize: '11px', color: '#94a3b8' }}>{desc}</p>
                    <p style={{ margin: 0, fontSize: '11px', fontWeight: 600, color }}>{action}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Documentation */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 20px', borderRadius: '14px', border: '1px solid #e9edf5', background: '#fff' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Books size={18} color="#64748b" />
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ margin: '0 0 2px', fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>Documentation complète</p>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Guides détaillés, tutoriels et référence API</p>
            </div>
            <a href="https://docs.naatalix.com" target="_blank" rel="noopener noreferrer"
              style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary, #6366f1)', textDecoration: 'none', flexShrink: 0 }}>
              docs.naatalix.com →
            </a>
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '16px', borderTop: '1px solid #e9edf5', fontSize: '11px', color: '#94a3b8' }}>
            <span>© 2026 ATAABA. Tous droits réservés.</span>
            <div style={{ display: 'flex', gap: '16px' }}>
              <Link to="/privacy" style={{ color: '#94a3b8', textDecoration: 'none' }}>Confidentialité</Link>
              <Link to="/terms" style={{ color: '#94a3b8', textDecoration: 'none' }}>CGU</Link>
              <Link to="/support" style={{ color: '#94a3b8', textDecoration: 'none' }}>Support</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
