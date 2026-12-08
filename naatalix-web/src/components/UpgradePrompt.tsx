import { Link } from 'react-router-dom'
import { usePermissions } from '@/hooks/usePermissions'

interface UpgradePromptProps {
  feature: string
  description?: string
  children?: React.ReactNode
}

export default function UpgradePrompt({ feature, description, children }: UpgradePromptProps) {
  const { isPro } = usePermissions()
  if (isPro) return <>{children}</>

  return (
    <div style={{ padding: 'clamp(24px, 4vw, 40px)', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <div style={{ maxWidth: '460px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
        {/* Lock icon */}
        <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: 'var(--color-primary-muted, #ccfbf1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </div>

        <div>
          <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', background: 'var(--color-primary-muted, #ccfbf1)', color: 'var(--color-primary)', marginBottom: '12px' }}>
            Fonctionnalité Pro
          </span>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--color-text)', marginBottom: '10px', letterSpacing: '-0.3px' }}>
            {feature}
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', lineHeight: 1.65 }}>
            {description ?? 'Cette fonctionnalité est disponible à partir du plan Pro. Passez au niveau supérieur pour y accéder.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to="/settings?tab=subscription"
            style={{ padding: '11px 24px', borderRadius: '10px', background: 'var(--color-primary)', color: '#fff', fontWeight: 700, fontSize: '14px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/>
            </svg>
            Passer au plan Pro
          </Link>
          <Link to="/dashboard"
            style={{ padding: '11px 20px', borderRadius: '10px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-text)', fontWeight: 600, fontSize: '14px', textDecoration: 'none' }}>
            Retour au tableau de bord
          </Link>
        </div>
      </div>
    </div>
  )
}
