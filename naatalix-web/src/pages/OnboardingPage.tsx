import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

const TOTAL_STEPS = 5

function IconUsers() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}
function IconDocument() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  )
}
function IconBox() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  )
}

function IconCheck() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function StepWelcome({ name, company, visible }: { name: string; company: string; visible: boolean }) {
  const items = useStaggerItems(visible, 4)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={itemStyle(items[0])}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-primary)' }}>
          Bienvenue sur Naatalix
        </span>
        <h1 style={{ fontSize: 'clamp(24px, 3.5vw, 34px)', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1.2, marginTop: '6px', letterSpacing: '-0.4px' }}>
          Bonjour, <span style={{ color: 'var(--color-primary)' }}>{name || 'ici'} !</span>
        </h1>
        {company && <p style={{ fontSize: '16px', color: 'var(--color-text-secondary)', fontWeight: 500, marginTop: '4px' }}>{company}</p>}
      </div>

      <p style={{ ...itemStyle(items[1]), fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.65, maxWidth: '440px' }}>
        Votre espace commercial est prêt. Naatalix centralise vos clients, devis, factures et stocks pour que vous puissiez vous concentrer sur <strong style={{ color: 'var(--color-text)' }}>développer votre activité</strong>.
      </p>

      <div style={{ ...itemStyle(items[2]), display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {[
          { icon: <IconUsers />, label: 'CRM & Clients', bg: 'rgba(var(--color-primary-rgb, 59,130,246),0.08)', color: 'var(--color-primary)' },
          { icon: <IconDocument />, label: 'Facturation', bg: 'rgba(234,88,12,0.08)', color: '#ea580c' },
          { icon: <IconBox />, label: 'Stock & Achats', bg: 'rgba(22,163,74,0.08)', color: '#16a34a' },
        ].map((f) => (
          <div key={f.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '16px 12px', borderRadius: '14px', background: f.bg, color: f.color }}>
            {f.icon}
            <span style={{ fontSize: '11px', fontWeight: 700, textAlign: 'center', color: f.color }}>{f.label}</span>
          </div>
        ))}
      </div>

      <div style={{ ...itemStyle(items[3]), display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a', flexShrink: 0 }} />
        Visite guidée en 4 étapes — 2 minutes
      </div>
    </div>
  )
}

function StepCRM({ visible }: { visible: boolean }) {
  const items = useStaggerItems(visible, 4)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={itemStyle(items[0])}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-primary)' }}>Étape 1 sur 3</span>
        <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: 'var(--color-text)', marginTop: '6px', letterSpacing: '-0.3px' }}>Gérez vos relations clients</h2>
        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginTop: '6px' }}>
          Un CRM conçu pour le commerce B2B — de la prospection à la fidélisation.
        </p>
      </div>

      <div style={{ ...itemStyle(items[1]), display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '14px' }}>
        {[{ label: 'Prospect', sub: 'Qualification' }, { label: 'Pipeline', sub: 'Suivi' }, { label: 'Client', sub: 'Conversion' }].map((s, i) => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary)' }}>{s.label}</div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{s.sub}</div>
            </div>
            {i < 2 && <div style={{ color: 'var(--color-text-muted)', fontSize: '16px' }}>→</div>}
          </div>
        ))}
      </div>

      <div style={itemStyle(items[2])}>
        {['Centralisez vos contacts clients et fournisseurs', 'Visualisez votre pipeline en Kanban', 'Assignez des tâches et rappels à votre équipe', 'Historique complet de chaque relation commerciale'].map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
            <div style={{ marginTop: '2px', width: '18px', height: '18px', borderRadius: '50%', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IconCheck />
            </div>
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{item}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StepFacturation({ visible }: { visible: boolean }) {
  const items = useStaggerItems(visible, 3)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={itemStyle(items[0])}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#ea580c' }}>Étape 2 sur 3</span>
        <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: 'var(--color-text)', marginTop: '6px', letterSpacing: '-0.3px' }}>De la prospection à l'encaissement</h2>
        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginTop: '6px' }}>
          Créez vos documents commerciaux en quelques clics et suivez chaque transaction.
        </p>
      </div>

      <div style={{ ...itemStyle(items[1]), display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
        {[
          { label: 'Devis', color: '#3b82f6', bg: 'rgba(59,130,246,0.08)' },
          { label: 'Commande', color: '#ea580c', bg: 'rgba(234,88,12,0.08)' },
          { label: 'Facture', color: '#16a34a', bg: 'rgba(22,163,74,0.08)' },
        ].map((s, i) => (
          <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '12px 8px', borderRadius: '12px', background: s.bg }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: s.color }}>{s.label}</span>
            </div>
            {i < 2 && <span style={{ color: 'var(--color-text-muted)', fontSize: '14px', flexShrink: 0 }}>→</span>}
          </div>
        ))}
      </div>

      <div style={itemStyle(items[2])}>
        {['Convertissez un devis en commande puis en facture en 1 clic', 'PDF professionnel avec votre en-tête et signature', 'Envoi par email intégré directement depuis Naatalix', 'Tableau de bord de trésorerie en temps réel'].map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
            <div style={{ marginTop: '2px', width: '18px', height: '18px', borderRadius: '50%', background: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IconCheck />
            </div>
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{item}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StepStock({ visible }: { visible: boolean }) {
  const items = useStaggerItems(visible, 3)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={itemStyle(items[0])}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#16a34a' }}>Étape 3 sur 3</span>
        <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: 'var(--color-text)', marginTop: '6px', letterSpacing: '-0.3px' }}>Stock & Achats sous contrôle</h2>
        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginTop: '6px' }}>
          Gérez vos fournisseurs, suivez vos stocks et anticipez vos réapprovisionnements.
        </p>
      </div>

      <div style={{ ...itemStyle(items[1]), display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', padding: '16px', background: 'rgba(22,163,74,0.06)', borderRadius: '14px' }}>
        {[
          { label: 'Fournisseurs', icon: <IconUsers />, sub: 'Contrats & tarifs' },
          { label: "Bon d'achat", icon: <IconDocument />, sub: 'Suivi commandes' },
          { label: 'Inventaire', icon: <IconBox />, sub: 'Alertes stock' },
        ].map((s) => (
          <div key={s.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', textAlign: 'center', color: '#16a34a' }}>
            {s.icon}
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-text)' }}>{s.label}</span>
            <span style={{ fontSize: '10px', color: 'var(--color-text-secondary)' }}>{s.sub}</span>
          </div>
        ))}
      </div>

      <div style={itemStyle(items[2])}>
        {["Référentiel produits avec prix d'achat et de vente", 'Alertes automatiques de rupture de stock', "Mouvements d'entrée/sortie traçables", 'Score de santé financière de vos fournisseurs'].map((item, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
            <div style={{ marginTop: '2px', width: '18px', height: '18px', borderRadius: '50%', background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <IconCheck />
            </div>
            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{item}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StepReady({ visible, onDone, onGoClient, onGoQuote }: {
  visible: boolean
  onDone: () => void
  onGoClient: () => void
  onGoQuote: () => void
}) {
  const items = useStaggerItems(visible, 2)
  const [checkScale, setCheckScale] = useState(0)
  useEffect(() => {
    if (visible) {
      const t = setTimeout(() => setCheckScale(1), 120)
      return () => clearTimeout(t)
    } else {
      setCheckScale(0)
    }
  }, [visible])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      <div style={{ ...itemStyle(items[0]), textAlign: 'center' }}>
        <div style={{
          width: '64px', height: '64px', borderRadius: '50%', background: 'var(--color-primary)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
          transform: `scale(${checkScale})`,
          transition: 'transform 0.4s cubic-bezier(0.34,1.56,0.64,1)',
        }}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h2 style={{ fontSize: 'clamp(22px, 3vw, 30px)', fontWeight: 800, color: 'var(--color-text)', letterSpacing: '-0.3px' }}>
          Votre espace est prêt !
        </h2>
        <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginTop: '6px' }}>Par où souhaitez-vous commencer ?</p>
      </div>

      <div style={{ ...itemStyle(items[1]), display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {[
          { title: 'Ajouter un premier client', desc: 'Commencez à alimenter votre CRM', action: onGoClient, color: 'var(--color-primary)', bg: 'rgba(59,130,246,0.06)' },
          { title: 'Créer un devis', desc: 'Rédigez votre premier document commercial', action: onGoQuote, color: '#ea580c', bg: 'rgba(234,88,12,0.06)' },
          { title: 'Explorer le tableau de bord', desc: "Vue d'ensemble de votre activité", action: onDone, color: '#16a34a', bg: 'rgba(22,163,74,0.06)' },
        ].map((item) => (
          <button key={item.title} onClick={item.action}
            style={{
              display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 16px',
              borderRadius: '14px', border: '1px solid var(--color-border)',
              background: 'var(--color-surface)', textAlign: 'left', cursor: 'pointer',
              transition: 'border-color 0.15s, background 0.15s', width: '100%',
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = item.color; (e.currentTarget as HTMLElement).style.background = item.bg }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)'; (e.currentTarget as HTMLElement).style.background = 'var(--color-surface)' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: item.color }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>{item.title}</div>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{item.desc}</div>
            </div>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2" style={{ marginLeft: 'auto', flexShrink: 0 }}>
              <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  )
}

// Stagger hook: returns array of booleans that turn true with delay offsets
function useStaggerItems(visible: boolean, count: number) {
  const [states, setStates] = useState<boolean[]>(Array(count).fill(false))
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    if (visible) {
      const newStates = Array(count).fill(false)
      Array.from({ length: count }).forEach((_, i) => {
        const t = setTimeout(() => {
          setStates((prev) => { const next = [...prev]; next[i] = true; return next })
        }, i * 90)
        timers.current.push(t)
      })
      setStates(newStates)
    } else {
      setStates(Array(count).fill(false))
    }
    return () => timers.current.forEach(clearTimeout)
  }, [visible, count])

  return states
}

function itemStyle(visible: boolean): React.CSSProperties {
  return {
    opacity: visible ? 1 : 0,
    transform: visible ? 'translateY(0)' : 'translateY(16px)',
    transition: 'opacity 0.35s ease, transform 0.35s ease',
  }
}

export default function OnboardingPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const company = useAuthStore((s) => s.company)

  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [animating, setAnimating] = useState(false)
  const [displayStep, setDisplayStep] = useState(0)
  const [slideIn, setSlideIn] = useState(true)

  const firstName = (user as any)?.prenom || (user as any)?.nom?.split(' ')[0] || ''
  const companyName = (company as any)?.nom || ''

  function changeStep(newStep: number, dir: number) {
    if (animating) return
    setAnimating(true)
    setDirection(dir)
    setSlideIn(false)

    setTimeout(() => {
      setStep(newStep)
      setDisplayStep(newStep)
      setSlideIn(true)
      setTimeout(() => setAnimating(false), 350)
    }, 250)
  }

  function next() {
    if (step < TOTAL_STEPS - 1) changeStep(step + 1, 1)
  }
  function back() {
    if (step > 0) changeStep(step - 1, -1)
  }
  function skip() {
    localStorage.setItem('naatalix_onboarded', '1')
    navigate('/dashboard', { replace: true })
  }
  function complete(to = '/dashboard') {
    localStorage.setItem('naatalix_onboarded', '1')
    navigate(to, { replace: true })
  }

  const isLast = step === TOTAL_STEPS - 1
  const slideOffset = direction > 0 ? 50 : -50

  const stepTitles = ['Bienvenue', 'CRM & Clients', 'Facturation', 'Stock & Achats', 'Tout est prêt !']
  const stepIcons = [
    <svg key={0} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
    <IconUsers key={1} />,
    <IconDocument key={2} />,
    <IconBox key={3} />,
    <svg key={4} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
  ]

  return (
    <div style={{ minHeight: '100vh', display: 'flex', fontFamily: 'var(--font-sans)', background: 'var(--color-background)' }}>

      {/* Left decorative panel */}
      <div className="hidden lg:flex" style={{
        width: '380px', flexShrink: 0, flexDirection: 'column', justifyContent: 'space-between',
        padding: '40px', position: 'relative', overflow: 'hidden',
        background: 'linear-gradient(145deg, #1e2a6b 0%, #2D3A8C 50%, #3d4fa8 100%)',
      }}>
        {/* Background blobs */}
        <div style={{ position: 'absolute', width: '240px', height: '240px', borderRadius: '50%', background: '#E8A020', opacity: 0.08, top: '-80px', right: '-80px', animation: 'blob1 8s ease-in-out infinite' }} />
        <div style={{ position: 'absolute', width: '180px', height: '180px', borderRadius: '50%', background: '#fff', opacity: 0.07, bottom: '100px', left: '-60px', animation: 'blob2 6s ease-in-out infinite' }} />

        {/* Logo */}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
              <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: '17px', lineHeight: 1 }}>Naatalix</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', marginTop: '2px' }}>par ATAABA</div>
          </div>
        </div>

        {/* Step info */}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{
            opacity: slideIn ? 1 : 0,
            transform: slideIn ? 'translateY(0)' : 'translateY(12px)',
            transition: 'opacity 0.35s ease, transform 0.35s ease',
            display: 'flex', flexDirection: 'column', gap: '12px',
          }}>
            <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
              {stepIcons[displayStep]}
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600, marginBottom: '4px' }}>
                {displayStep === 0 ? 'Mise en route' : `Étape ${displayStep} sur ${TOTAL_STEPS - 1}`}
              </div>
              <div style={{ color: '#fff', fontSize: '20px', fontWeight: 700 }}>{stepTitles[displayStep]}</div>
            </div>
          </div>

          {/* Step dots */}
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div key={i} style={{
                height: '4px', borderRadius: '100px',
                width: i === step ? '28px' : '8px',
                background: i <= step ? '#E8A020' : 'rgba(255,255,255,0.18)',
                transition: 'width 0.3s ease, background 0.3s ease',
              }} />
            ))}
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1, color: 'rgba(255,255,255,0.25)', fontSize: '12px' }}>
          © {new Date().getFullYear()} ATAABA. Tous droits réservés.
        </div>
      </div>

      {/* Right content panel */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>

        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px' }}>
          <div className="lg:hidden" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>Naatalix</span>
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>par ATAABA</span>
          </div>
          <div className="hidden lg:block" />
          {!isLast && (
            <button onClick={skip}
              style={{ fontSize: '13px', color: 'var(--color-text-secondary)', background: 'none', border: 'none', cursor: 'pointer', padding: '6px 12px', borderRadius: '8px', transition: 'color 0.15s' }}
              onMouseEnter={(e) => ((e.target as HTMLElement).style.color = 'var(--color-text)')}
              onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'var(--color-text-secondary)')}>
              Passer la visite
            </button>
          )}
        </div>

        {/* Step content */}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'clamp(16px, 4vw, 48px) clamp(20px, 5vw, 60px)', overflow: 'hidden' }}>
          <div style={{ width: '100%', maxWidth: '500px' }}>
            <div style={{
              opacity: slideIn ? 1 : 0,
              transform: slideIn ? 'translateX(0)' : `translateX(${slideOffset}px)`,
              transition: slideIn ? 'opacity 0.3s ease, transform 0.3s ease' : 'opacity 0.22s ease, transform 0.22s ease',
            }}>
              {displayStep === 0 && <StepWelcome name={firstName} company={companyName} visible={slideIn} />}
              {displayStep === 1 && <StepCRM visible={slideIn} />}
              {displayStep === 2 && <StepFacturation visible={slideIn} />}
              {displayStep === 3 && <StepStock visible={slideIn} />}
              {displayStep === 4 && (
                <StepReady visible={slideIn}
                  onDone={() => complete('/dashboard')}
                  onGoClient={() => complete('/crm/clients')}
                  onGoQuote={() => complete('/erp/quotes/new')}
                />
              )}
            </div>
          </div>
        </div>

        {/* Navigation */}
        {!isLast && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 clamp(20px, 5vw, 60px) 24px' }}>
            <button onClick={back} disabled={step === 0}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 16px',
                borderRadius: '10px', border: '1px solid var(--color-border)',
                background: 'var(--color-surface)', color: 'var(--color-text-secondary)',
                fontSize: '13px', fontWeight: 500, cursor: step === 0 ? 'not-allowed' : 'pointer',
                opacity: step === 0 ? 0.35 : 1, transition: 'opacity 0.2s',
              }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              Retour
            </button>
            <button onClick={next}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 24px',
                borderRadius: '10px', border: 'none', background: 'var(--color-primary)',
                color: '#fff', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
                transition: 'opacity 0.2s', boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
              }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.opacity = '0.9')}
              onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.opacity = '1')}>
              {step === TOTAL_STEPS - 2 ? 'Terminer' : 'Continuer'}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <style>{`
        @keyframes blob1 { 0%,100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.2) rotate(15deg); } }
        @keyframes blob2 { 0%,100% { transform: scale(1) translateY(0); } 50% { transform: scale(1.15) translateY(-20px); } }
      `}</style>
    </div>
  )
}
