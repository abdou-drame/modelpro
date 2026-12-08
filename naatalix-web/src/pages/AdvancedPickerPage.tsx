import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import type { Simulation } from '@/lib/api'
import { ChartBar, ArrowRight, TrendUp } from '@phosphor-icons/react'
import { usePermissions } from '@/hooks/usePermissions'
import UpgradePrompt from '@/components/UpgradePrompt'

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })

const card: React.CSSProperties = {
  background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px',
  padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)',
}

export default function AdvancedPickerPage() {
  const navigate = useNavigate()
  const { isPro } = usePermissions()

  const { data, isLoading } = useQuery({
    queryKey: ['simulations'],
    queryFn: () => profitabilityApi.listSimulations({ limit: 100 }).then((r) => r.data),
    enabled: isPro,
  })

  const sims: Simulation[] = ((data as any)?.data ?? (Array.isArray(data) ? data : [])).filter(
    (s: Simulation) => !s.archive,
  )

  if (!isPro) return <UpgradePrompt feature="Analyse avancée" description="Effectuez des analyses de sensibilité, simulez des scénarios de prix et de coûts, et modélisez des remises sur vos modèles de rentabilité." />

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(14px,3vw,24px)' }}>
      <style>{`
        .adv-card:hover { border-color: var(--color-primary) !important; box-shadow: 0 4px 16px rgba(13,148,136,.1) !important; transform: translateY(-2px); }
        .adv-card { transition: all 0.15s; }
      `}</style>

      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <ChartBar size={22} weight="fill" color="var(--color-primary)" />
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>
            Analyse avancée
          </h1>
          <span style={{ padding: '2px 10px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: '#fef9c3', color: '#b45309' }}>Pro+</span>
        </div>
        <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
          Sélectionnez une simulation pour accéder aux scénarios, à la sensibilité et aux analyses de remises.
        </p>
      </div>

      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '16px' }}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ height: '140px', borderRadius: '16px', background: 'linear-gradient(90deg,#f1f5f9 25%,#e9edf5 50%,#f1f5f9 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', border: '1px solid #e9edf5' }} />
          ))}
          <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
        </div>
      ) : sims.length === 0 ? (
        <div style={{ ...card, padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '20px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <TrendUp size={32} color="#94a3b8" />
          </div>
          <div>
            <p style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>Aucune simulation</p>
            <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8', maxWidth: '360px' }}>
              Créez d'abord une simulation pour pouvoir lancer une analyse avancée.
            </p>
          </div>
          <button
            onClick={() => navigate('/profitability/simulations/new')}
            style={{ padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
            Créer une simulation <ArrowRight size={13} weight="bold" />
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: '16px' }}>
          {sims.map((sim) => {
            const price = sim.prixEnvisage ?? sim.prixVente ?? 0
            const qty   = sim.quantitePrevue ?? sim.quantite ?? 0
            return (
              <article
                key={sim.id}
                className="adv-card"
                onClick={() => navigate(`/profitability/simulations/${sim.id}/analysis`)}
                style={{ ...card, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#1e293b', flex: 1 }}>{sim.nom}</h3>
                  <ChartBar size={16} weight="fill" color="var(--color-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '10px' }}>
                  {[
                    { label: 'Prix envisagé', value: fmtFCFA(price) },
                    { label: 'Volume prévu',   value: `${qty} unités` },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <p style={{ margin: '0 0 2px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</p>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{value}</p>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Créée le {fmtDate(sim.createdAt)}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>
                    Analyser <ArrowRight size={12} weight="bold" />
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
