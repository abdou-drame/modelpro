import { useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  SquaresFour, Users, Kanban, CheckSquare, FileText, Package,
  Invoice, Storefront, Truck, ShoppingCart, ChartLine, Gauge,
  CaretLeft, CaretRight, ChartBar, Cube, X,
} from '@phosphor-icons/react'
import { useAuthStore } from '@/store/authStore'
import { usePermissions } from '@/hooks/usePermissions'
import { useThemeStore } from '@/store/themeStore'

type NavItem = {
  href: string
  label: string
  icon: React.ReactNode
  plan?: 'all' | 'pro'
}

const NAV: { section: string | null; items: NavItem[] }[] = [
  {
    section: null,
    items: [
      { href: '/dashboard', label: 'Tableau de bord', icon: <SquaresFour size={18} weight="duotone" /> },
    ],
  },
  {
    section: 'CRM',
    items: [
      { href: '/crm/clients',  label: 'Clients',           icon: <Users size={18} weight="duotone" />,       plan: 'all' },
      { href: '/crm/pipeline', label: 'Pipeline',           icon: <Kanban size={18} weight="duotone" />,      plan: 'pro' },
      { href: '/crm/tasks',    label: 'Tâches & Relances',  icon: <CheckSquare size={18} weight="duotone" />, plan: 'all' },
    ],
  },
  {
    section: 'Commercial',
    items: [
      { href: '/erp/quotes',   label: 'Devis',     icon: <FileText size={18} weight="duotone" />, plan: 'all' },
      { href: '/erp/orders',   label: 'Commandes', icon: <Package size={18} weight="duotone" />,  plan: 'all' },
      { href: '/erp/invoices', label: 'Factures',  icon: <Invoice size={18} weight="duotone" />,  plan: 'all' },
    ],
  },
  {
    section: 'Opérations',
    items: [
      { href: '/products',        label: 'Catalogue',        icon: <Storefront size={18} weight="duotone" />,   plan: 'all' },
      { href: '/stock',           label: 'Stock',            icon: <Cube size={18} weight="duotone" />,         plan: 'all' },
      { href: '/suppliers',       label: 'Fournisseurs',     icon: <Truck size={18} weight="duotone" />,        plan: 'all' },
      { href: '/purchase-orders', label: 'Bons de commande', icon: <ShoppingCart size={18} weight="duotone" />, plan: 'all' },
    ],
  },
  {
    section: 'Finances',
    items: [
      { href: '/profitability',             label: 'Santé financière', icon: <Gauge size={18} weight="duotone" />,     plan: 'pro' },
      { href: '/profitability/simulations', label: 'Simulations',      icon: <ChartLine size={18} weight="duotone" />, plan: 'pro' },
      { href: '/profitability/advanced',    label: 'Analyse avancée',  icon: <ChartBar size={18} weight="duotone" />,  plan: 'pro' },
    ],
  },
]

function NavItems({ collapsed, onItemClick }: { collapsed: boolean; onItemClick?: () => void }) {
  const location = useLocation()
  const { isPro } = usePermissions()

  const isActive = (href: string) =>
    href === '/dashboard'
      ? location.pathname === '/dashboard' || location.pathname === '/'
      : location.pathname.startsWith(href)

  return (
    <nav style={{ flex: 1, overflowY: 'auto', padding: '8px 0', display: 'flex', flexDirection: 'column', gap: '0' }}>
      {NAV.map((group, gi) => {
        const visibleItems = group.items.filter((item) => !item.plan || item.plan === 'all' || isPro)
        if (visibleItems.length === 0) return null
        return (
          <div key={gi} style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {group.section && !collapsed && (
              <span style={{ padding: '12px 16px 4px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'color-mix(in srgb, var(--color-sidebar-text) 50%, transparent)', display: 'block' }}>
                {group.section}
              </span>
            )}
            {visibleItems.map((item) => {
              const active = isActive(item.href)
              return (
                <NavLink key={item.href} to={item.href}
                  title={collapsed ? item.label : undefined}
                  onClick={onItemClick}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    margin: '0 8px', padding: '8px 10px', borderRadius: '10px',
                    textDecoration: 'none', transition: 'background 0.12s',
                    color: active ? '#ffffff' : 'var(--color-sidebar-text)',
                    background: active ? 'var(--color-primary)' : 'transparent',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    position: 'relative',
                  }}
                  onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'var(--color-sidebar-hover)' }}
                  onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{item.icon}</span>
                  {!collapsed && (
                    <>
                      <span style={{ fontSize: '13px', fontWeight: 500, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</span>
                      {item.plan === 'pro' && !isPro && (
                        <span style={{ fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', padding: '1px 6px', borderRadius: '4px', background: 'var(--color-primary-light)', color: 'var(--color-primary-dark)', flexShrink: 0 }}>Pro</span>
                      )}
                    </>
                  )}
                  {/* Tooltip collapsed */}
                  {collapsed && (
                    <div style={{ position: 'absolute', left: 'calc(100% + 8px)', background: 'var(--color-text)', color: 'var(--color-surface)', padding: '5px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap', pointerEvents: 'none', opacity: 0, transition: 'opacity 0.15s', zIndex: 50 }}
                      className="sidebar-tooltip">
                      {item.label}
                    </div>
                  )}
                </NavLink>
              )
            })}
          </div>
        )
      })}
    </nav>
  )
}

export default function Sidebar() {
  const company = useAuthStore((s) => s.company)
  const { sidebarCollapsed, toggleSidebar, mobileSidebarOpen, setMobileSidebarOpen } = useThemeStore()

  const companyName = company?.nom ?? 'Mon entreprise'
  const planCode    = (company as any)?.subscription?.plan?.code ?? 'essentiel'

  // Close mobile sidebar on route change
  const location = useLocation()
  useEffect(() => { setMobileSidebarOpen(false) }, [location.pathname, setMobileSidebarOpen])

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    document.body.style.overflow = mobileSidebarOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileSidebarOpen])

  const SidebarContent = ({ mobile }: { mobile?: boolean }) => (
    <div style={{
      width: mobile ? '260px' : (sidebarCollapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width)'),
      height: '100%', display: 'flex', flexDirection: 'column',
      background: 'var(--color-sidebar-bg)', borderRight: '1px solid var(--color-sidebar-border)',
      transition: mobile ? 'none' : 'width 0.2s',
    }}>
      <style>{`.sidebar-tooltip { opacity: 0; } .sidebar-nav-item:hover .sidebar-tooltip { opacity: 1 !important; }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderBottom: '1px solid var(--color-sidebar-border)', flexShrink: 0 }}>
        {(!sidebarCollapsed || mobile) ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
                <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="16" cy="23" r="2.5" fill="white" opacity="0.7" />
              </svg>
            </div>
            <div style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: '14px', fontWeight: 700, color: '#fff', lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Naatalix</span>
              <span style={{ display: 'block', fontSize: '10px', marginTop: '2px', color: 'var(--color-sidebar-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{companyName}</span>
            </div>
          </div>
        ) : (
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto' }}>
            <svg width="16" height="16" viewBox="0 0 32 32" fill="none">
              <path d="M7 24V8L16 17L25 8V24" stroke="white" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        )}
        {mobile ? (
          <button onClick={() => setMobileSidebarOpen(false)}
            style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-sidebar-text)', flexShrink: 0 }}>
            <X size={16} weight="bold" />
          </button>
        ) : (
          <button onClick={toggleSidebar} title={sidebarCollapsed ? 'Agrandir' : 'Réduire'}
            style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-sidebar-text)', flexShrink: 0 }}>
            {sidebarCollapsed ? <CaretRight size={14} weight="bold" /> : <CaretLeft size={14} weight="bold" />}
          </button>
        )}
      </div>

      {/* Plan badge */}
      {(!sidebarCollapsed || mobile) && (
        <div style={{ padding: '8px 12px', flexShrink: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: '6px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', background: 'color-mix(in srgb, var(--color-primary) 25%, transparent)', color: 'var(--color-primary-light)' }}>
            Plan {planCode}
          </span>
        </div>
      )}

      <NavItems collapsed={!mobile && sidebarCollapsed} onItemClick={mobile ? () => setMobileSidebarOpen(false) : undefined} />
    </div>
  )

  return (
    <>
      {/* Desktop sidebar */}
      <aside style={{
        display: 'none',
        position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 40,
        width: sidebarCollapsed ? 'var(--sidebar-width-collapsed)' : 'var(--sidebar-width)',
        transition: 'width 0.2s',
      }} className="sidebar-desktop">
        <style>{`@media(min-width:1024px){.sidebar-desktop{display:block!important;}}`}</style>
        <SidebarContent />
      </aside>

      {/* Mobile overlay */}
      {mobileSidebarOpen && (
        <>
          {/* Backdrop */}
          <div onClick={() => setMobileSidebarOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 49, backdropFilter: 'blur(2px)' }} />
          {/* Drawer */}
          <div style={{ position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 50, display: 'flex' }}>
            <SidebarContent mobile />
          </div>
        </>
      )}
    </>
  )
}
