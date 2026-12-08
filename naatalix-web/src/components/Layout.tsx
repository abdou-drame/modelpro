import { useEffect, useState, useRef } from 'react'
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Sidebar from './Sidebar'
import { companyApi, notificationsApi } from '@/lib/api'
import type { Company, AppNotification } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { usePermissions } from '@/hooks/usePermissions'
import { useThemeStore } from '@/store/themeStore'

/* ── Route label map ────────────────────────────────────────────────────────── */
const ROUTE_LABELS: Record<string, string> = {
  crm:               'CRM',
  clients:           'Clients',
  pipeline:          'Pipeline',
  tasks:             'Tâches & Relances',
  erp:               'Commercial',
  quotes:            'Devis',
  orders:            'Commandes',
  invoices:          'Factures',
  products:          'Catalogue',
  stock:             'Stock',
  suppliers:         'Fournisseurs',
  'purchase-orders': 'Bons de commande',
  profitability:     'Finances',
  simulations:       'Simulations',
  advanced:          'Analyse avancée',
  settings:          'Paramètres',
  support:           'Support',
  new:               'Nouveau',
}

/* ── Breadcrumb ─────────────────────────────────────────────────────────────── */
function Breadcrumb() {
  const location = useLocation()
  const parts    = location.pathname.split('/').filter(Boolean)

  if (parts.length === 0 || parts[0] === 'dashboard') return null

  const crumbs = parts.map((p, i) => ({
    label:  ROUTE_LABELS[p] ?? (isNaN(Number(p)) ? p : `#${p}`),
    path:   '/' + parts.slice(0, i + 1).join('/'),
    isLast: i === parts.length - 1,
  }))

  return (
    <nav style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', minWidth: 0, overflow: 'hidden' }}>
      {crumbs.map((c, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: c.isLast ? 1 : 0, minWidth: c.isLast ? 0 : undefined }}>
          {i > 0 && <span style={{ color: 'var(--color-text-muted)', flexShrink: 0 }}>/</span>}
          {c.isLast ? (
            <span style={{ fontWeight: 600, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.label}</span>
          ) : (
            <Link to={c.path} style={{ color: 'var(--color-text-muted)', textDecoration: 'none', whiteSpace: 'nowrap' }}
              onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.textDecoration = 'underline')}
              onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.textDecoration = 'none')}>
              {c.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  )
}

/* ── Notification bell ──────────────────────────────────────────────────────── */
const NOTIF_TYPE_COLOR: Record<string, { bg: string; color: string }> = {
  stock_alert:  { bg: '#fee2e2', color: '#dc2626' },
  invoice:      { bg: '#dbeafe', color: '#1d4ed8' },
  payment:      { bg: '#dcfce7', color: '#15803d' },
  paiement:     { bg: '#dcfce7', color: '#15803d' },
  task:         { bg: '#fef9c3', color: '#b45309' },
  default:      { bg: '#f1f5f9', color: '#475569' },
}

function fmtRelTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins  = Math.floor(diff / 60_000)
  if (mins < 1)  return 'à l\'instant'
  if (mins < 60) return `il y a ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `il y a ${hrs} h`
  const days = Math.floor(hrs / 24)
  return `il y a ${days} j`
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const qc  = useQueryClient()

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn:  () => notificationsApi.list().then((r) => r.data),
    refetchInterval: 60_000,
  })

  const unread = (notifications as AppNotification[]).filter((n) => !n.lu).length

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen((v) => !v)} title="Notifications"
        style={{ position: 'relative', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid var(--color-border)', background: open ? 'var(--color-surface-low)' : 'var(--color-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--color-text-muted)', transition: 'background 0.15s' }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-low)')}
        onMouseLeave={(e) => { if (!open) (e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface)' }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        {unread > 0 && (
          <span style={{ position: 'absolute', top: '5px', right: '5px', width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', border: '1.5px solid var(--color-surface)' }} />
        )}
      </button>

      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: '320px', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '16px', boxShadow: '0 8px 32px rgba(0,0,0,0.12)', zIndex: 100, overflow: 'hidden' }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>Notifications</span>
              {unread > 0 && (
                <span style={{ padding: '1px 7px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fee2e2', color: '#dc2626' }}>{unread}</span>
              )}
            </div>
            {unread > 0 && (
              <button onClick={() => markAllMutation.mutate()} disabled={markAllMutation.isPending}
                style={{ fontSize: '11px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                Tout marquer lu
              </button>
            )}
          </div>

          {/* List */}
          <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
            {(notifications as AppNotification[]).length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center', fontSize: '13px', color: 'var(--color-text-muted)' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: '8px', opacity: 0.4 }}>
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                <p style={{ margin: 0 }}>Aucune notification</p>
              </div>
            ) : (
              (notifications as AppNotification[]).map((n) => {
                const col = NOTIF_TYPE_COLOR[n.type] ?? NOTIF_TYPE_COLOR.default
                return (
                  <div key={n.id}
                    onClick={() => { if (!n.lu) markReadMutation.mutate(n.id) }}
                    style={{ display: 'flex', gap: '10px', padding: '12px 16px', borderBottom: '1px solid var(--color-border)', cursor: !n.lu ? 'pointer' : 'default', background: n.lu ? 'transparent' : 'color-mix(in srgb, var(--color-primary) 3%, transparent)', transition: 'background 0.12s' }}
                    onMouseEnter={(e) => { if (!n.lu) (e.currentTarget as HTMLDivElement).style.background = 'color-mix(in srgb, var(--color-primary) 6%, transparent)' }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = n.lu ? 'transparent' : 'color-mix(in srgb, var(--color-primary) 3%, transparent)' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: !n.lu ? '#3b82f6' : 'transparent', marginTop: '5px', flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: '0 0 2px', fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.titre}</p>
                      <p style={{ margin: '0 0 4px', fontSize: '11px', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>{n.description}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ padding: '1px 7px', borderRadius: '100px', fontSize: '10px', fontWeight: 600, background: col.bg, color: col.color }}>{n.type.replace(/_/g, ' ')}</span>
                        <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>{fmtRelTime(n.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer */}
          {(notifications as AppNotification[]).length > 0 && (
            <div style={{ padding: '10px 16px', borderTop: '1px solid var(--color-border)', textAlign: 'center' }}>
              <Link to="/settings?tab=journal" onClick={() => setOpen(false)}
                style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textDecoration: 'none' }}>
                Voir le journal d'activité →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Profile dropdown ───────────────────────────────────────────────────────── */
function ProfileDropdown() {
  const user    = useAuthStore((s) => s.user)
  const company = useAuthStore((s) => s.company)
  const logout  = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const firstName = user?.prenom ?? ''
  const lastName  = user?.nom    ?? ''
  const initials  = ((firstName[0] ?? '') + (lastName[0] ?? '')).toUpperCase() || '?'
  const fullName  = [firstName, lastName].filter(Boolean).join(' ') || 'Utilisateur'
  const role      = user?.companyRole ?? 'admin'
  const plan      = (company as any)?.subscription?.plan?.code ?? 'essentiel'

  function handleLogout() {
    logout()
    localStorage.removeItem('naatalix_onboarded')
    navigate('/login')
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '5px 10px 5px 5px', borderRadius: '100px',
          border: '1px solid var(--color-border)', background: 'var(--color-surface)',
          cursor: 'pointer', transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface-low)')}
        onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'var(--color-surface)')}
      >
        {/* Avatar */}
        <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 800, flexShrink: 0 }}>
          {initials}
        </div>
        {/* Name */}
        <span className="profile-name" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {firstName || fullName}
        </span>
        {/* Chevron */}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0,
          width: '240px', background: 'var(--color-surface)',
          border: '1px solid var(--color-border)', borderRadius: '14px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          zIndex: 100, overflow: 'hidden',
        }}>
          {/* User info */}
          <div style={{ padding: '16px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: '12px', alignItems: 'center' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: 800, flexShrink: 0 }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fullName}</p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>{role}</p>
              <div style={{ marginTop: '5px' }}>
                <span style={{ padding: '1px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: 'var(--color-primary-muted)', color: 'var(--color-primary)' }}>
                  {plan}
                </span>
              </div>
            </div>
          </div>

          {/* Company */}
          {company?.nom && (
            <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{company.nom}</span>
            </div>
          )}

          {/* Links */}
          <div style={{ padding: '6px' }}>
            {[
              { label: 'Paramètres du compte', to: '/settings', icon: (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              )},
              { label: 'Support', to: '/support', icon: (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              )},
            ].map((item) => (
              <Link key={item.to} to={item.to}
                onClick={() => setOpen(false)}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '8px', fontSize: '13px', color: 'var(--color-text)', textDecoration: 'none', transition: 'background 0.12s' }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = 'var(--color-surface-low)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = 'transparent')}>
                <span style={{ color: 'var(--color-text-muted)', display: 'flex' }}>{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </div>

          {/* Logout */}
          <div style={{ padding: '6px', borderTop: '1px solid var(--color-border)' }}>
            <button
              onClick={handleLogout}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '8px', fontSize: '13px', color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', transition: 'background 0.12s', textAlign: 'left' }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = '#fee2e2')}
              onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = 'transparent')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Déconnexion
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Trial banner ────────────────────────────────────────────────────────────── */
const TRIAL_DISMISS_KEY = `trial_banner_dismissed_${new Date().toDateString()}`

function TrialBanner() {
  const { isTrialing, isExpired, daysLeftInTrial } = usePermissions()
  const [dismissed, setDismissed] = useState(() => !!localStorage.getItem(TRIAL_DISMISS_KEY))

  function dismiss() {
    localStorage.setItem(TRIAL_DISMISS_KEY, '1')
    setDismissed(true)
  }

  if (dismissed) return null

  if (isExpired) {
    return (
      <div style={{ width: '100%', padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: 'var(--color-danger-bg)', color: 'var(--color-danger-text)', fontSize: '13px' }}>
        <span style={{ fontWeight: 500 }}>Votre abonnement a expiré — espace en lecture seule.</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <Link to="/settings?tab=subscription" style={{ padding: '4px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, color: '#fff', background: 'var(--color-danger)', textDecoration: 'none' }}>
            Renouveler
          </Link>
          <button onClick={dismiss} title="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.6, display: 'flex', alignItems: 'center', padding: '2px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
    )
  }
  if (isTrialing) {
    const urgent = daysLeftInTrial <= 3
    return (
      <div style={{ width: '100%', padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: urgent ? 'var(--color-danger-bg)' : 'var(--color-warning-bg)', color: urgent ? 'var(--color-danger-text)' : 'var(--color-warning-text)', fontSize: '13px' }}>
        <span style={{ fontWeight: 500 }}>
          {daysLeftInTrial === 0 ? "Votre essai se termine aujourd'hui." : `Essai gratuit — ${daysLeftInTrial} jour${daysLeftInTrial > 1 ? 's' : ''} restant${daysLeftInTrial > 1 ? 's' : ''}.`}
          {' '}Accès Business complet pendant toute la période.
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <Link to="/settings?tab=subscription" style={{ padding: '4px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, color: '#fff', background: 'var(--color-primary)', textDecoration: 'none' }}>
            Choisir un plan
          </Link>
          <button onClick={dismiss} title="J'ai compris" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.6, display: 'flex', alignItems: 'center', padding: '2px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
    )
  }
  return null
}

/* ── Layout ─────────────────────────────────────────────────────────────────── */
export default function Layout() {
  const token          = useAuthStore((s) => s.token)
  const userId         = useAuthStore((s) => s.user?.id)
  const refreshCompany = useAuthStore((s) => s.refreshCompany)
  const { sidebarCollapsed, toggleMobileSidebar } = useThemeStore()

  const { data: freshCompany } = useQuery({
    queryKey: ['company-me', userId],
    queryFn:  () => companyApi.getMe().then((r) => r.data),
    enabled:  !!token,
    staleTime: 2 * 60 * 1000,
  })

  useEffect(() => {
    if (freshCompany) refreshCompany(freshCompany as Company)
  }, [freshCompany, refreshCompany])

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--color-background)', fontFamily: 'var(--font-sans)' }}>
      <Sidebar />

      <style>{`
        @media(max-width:1023px){.layout-main-content{margin-left:0!important;}}
      `}</style>
      <div className="layout-main-content"
        style={{
          flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0,
          height: '100vh', overflow: 'hidden',
          marginLeft: sidebarCollapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width)',
          transition: 'margin-left 0.2s',
        }}
      >
        <TrialBanner />

        {/* ── Top header ──────────────────────────────────────────────────── */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 30,
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '0 clamp(12px,2.5vw,24px)', height: '56px', flexShrink: 0,
          background: 'var(--color-surface)',
          borderBottom: '1px solid var(--color-border)',
        }}>
          {/* Mobile: hamburger */}
          <button onClick={toggleMobileSidebar}
            className="layout-hamburger"
            style={{ display: 'none', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid var(--color-border)', background: 'var(--color-surface)', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--color-text-muted)', flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <style>{`
            @media(max-width:1023px){.layout-hamburger{display:flex!important;}}
            @media(max-width:640px){.profile-name{display:none!important;}}
          `}</style>

          {/* Left: breadcrumb — flex:1 so it shrinks before the right panel */}
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            <Breadcrumb />
          </div>

          {/* Right: notifications + profile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <NotificationBell />
            <ProfileDropdown />
          </div>
        </header>

        {/* ── Page content ─────────────────────────────────────────────────── */}
        <main style={{ flex: 1, padding: '0', overflowY: 'auto', minHeight: 0 }}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
