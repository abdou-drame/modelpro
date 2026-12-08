import { useMemo, useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, FloppyDisk, ChartBar, CheckCircle, Warning, XCircle } from '@phosphor-icons/react'
import { profitabilityApi } from '@/lib/api'

const formatFCFA = (n: number) => {
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${abs} FCFA`
}

const COSTS_DEF = [
  { key: 'achat',      libelle: "Prix d'achat fournisseur",  categorie: 'achat',      type: 'variable' as const },
  { key: 'transport',  libelle: 'Transport & manutention',   categorie: 'transport',  type: 'variable' as const },
  { key: 'loyer',      libelle: 'Loyer & entrepôt',          categorie: 'loyer',      type: 'fixe'     as const },
  { key: 'salaires',   libelle: 'Salaires & charges',        categorie: 'salaires',   type: 'fixe'     as const },
]

function findCostId(rawCosts: any[], def: typeof COSTS_DEF[0]): number | null {
  const found = rawCosts.find((c: any) => c.categorie === def.categorie || c.libelle === def.libelle)
  return found?.id ?? null
}
function findCostAmount(rawCosts: any[], def: typeof COSTS_DEF[0]): number {
  const found = rawCosts.find((c: any) => c.categorie === def.categorie || c.libelle === def.libelle)
  return found?.montant ?? 0
}

const C = {
  bg: '#f8fafc',
  surface: '#ffffff',
  border: '#e2e8f0',
  borderFocus: '#0d9488',
  primary: '#0d9488',
  primaryLight: 'rgba(13,148,136,0.1)',
  text: '#0f172a',
  muted: '#64748b',
  success: '#15803d',
  successBg: 'rgba(21,128,61,0.08)',
  warning: '#b45309',
  warningBg: 'rgba(180,83,9,0.08)',
  danger: '#dc2626',
  dangerBg: 'rgba(220,38,38,0.08)',
  radius: '12px',
  radiusSm: '8px',
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <span style={{ fontSize: '12px', fontWeight: 500, color: C.muted }}>{label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{
          width: '100%', padding: '10px 12px', borderRadius: C.radiusSm,
          border: `1.5px solid ${C.border}`, background: C.bg,
          fontSize: '14px', fontVariantNumeric: 'tabular-nums', textAlign: 'right',
          outline: 'none', transition: 'border-color 0.15s', color: C.text,
          boxSizing: 'border-box',
        }}
        onFocus={(e) => { e.currentTarget.style.borderColor = C.borderFocus }}
        onBlur={(e) => { e.currentTarget.style.borderColor = C.border }}
      />
    </label>
  )
}

export default function SimulationFormPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isEdit = !!id && id !== 'new'
  const numId = isEdit ? Number(id) : null

  const [nom, setNom] = useState('Nouvelle simulation')
  const [prixVente, setPrixVente] = useState(25000)
  const [quantite, setQuantite] = useState(100)
  const [achat, setAchat] = useState(15000)
  const [transport, setTransport] = useState(1000)
  const [loyer, setLoyer] = useState(200000)
  const [salaires, setSalaires] = useState(150000)
  const [costIds, setCostIds] = useState<Record<string, number | null>>({})
  const [saving, setSaving] = useState(false)

  const { data: existing } = useQuery({
    queryKey: ['simulation', numId],
    queryFn: () => profitabilityApi.getSimulation(numId!).then((r) => r.data),
    enabled: !!numId,
  })

  useEffect(() => {
    if (!existing) return
    const sim = existing as any
    setNom(sim.nom ?? '')
    setPrixVente(sim.prixVente ?? 0)
    setQuantite(sim.quantite ?? 100)
    const rawCosts = sim.couts ?? sim.costs ?? []
    setAchat(findCostAmount(rawCosts, COSTS_DEF[0]))
    setTransport(findCostAmount(rawCosts, COSTS_DEF[1]))
    setLoyer(findCostAmount(rawCosts, COSTS_DEF[2]))
    setSalaires(findCostAmount(rawCosts, COSTS_DEF[3]))
    setCostIds({
      achat:     findCostId(rawCosts, COSTS_DEF[0]),
      transport: findCostId(rawCosts, COSTS_DEF[1]),
      loyer:     findCostId(rawCosts, COSTS_DEF[2]),
      salaires:  findCostId(rawCosts, COSTS_DEF[3]),
    })
  }, [existing])

  const results = useMemo(() => {
    const vol = Math.max(1, quantite)
    const variableUnit = achat + transport
    const totalFixed = loyer + salaires
    const fixedPerUnit = totalFixed / vol
    const fullUnitCost = variableUnit + fixedPerUnit
    const unitProfit = prixVente - fullUnitCost
    const netMarginPct = prixVente > 0 ? (unitProfit / prixVente) * 100 : 0
    const roiPct = fullUnitCost > 0 ? (unitProfit / fullUnitCost) * 100 : 0
    const unitContribution = prixVente - variableUnit
    const breakEvenUnits = unitContribution > 0 ? Math.ceil(totalFixed / unitContribution) : null
    const breakEvenRevenue = breakEvenUnits !== null ? breakEvenUnits * prixVente : null
    const status = unitProfit <= 0
      ? { label: 'Déficitaire', color: C.danger, bg: C.dangerBg, Icon: XCircle }
      : netMarginPct < 15
      ? { label: 'Marge faible', color: C.warning, bg: C.warningBg, Icon: Warning }
      : { label: 'Rentable', color: C.success, bg: C.successBg, Icon: CheckCircle }
    return { fullUnitCost, unitProfit, netMarginPct, roiPct,
      floorPrice: fullUnitCost, recommendedPrice: fullUnitCost / 0.8, premiumPrice: fullUnitCost / 0.7,
      breakEvenUnits, breakEvenRevenue, status }
  }, [prixVente, quantite, achat, transport, loyer, salaires])

  const costAmounts: Record<string, number> = { achat, transport, loyer, salaires }

  const handleSave = async () => {
    setSaving(true)
    try {
      let simId = numId
      if (!isEdit) {
        const res = await profitabilityApi.createSimulation({ nom, prixVente, quantite })
        simId = (res.data as any).id
      } else {
        await profitabilityApi.updateSimulation(simId!, { nom, prixVente, quantite })
      }
      await Promise.all(
        COSTS_DEF.map((def) => {
          const montant = costAmounts[def.key]
          const existingId = costIds[def.key]
          if (existingId) return profitabilityApi.updateCost(simId!, existingId, { montant })
          return profitabilityApi.addCost(simId!, { libelle: def.libelle, categorie: def.categorie, type: def.type, montant })
        }),
      )
      qc.invalidateQueries({ queryKey: ['simulations'] })
      navigate(`/profitability/simulations/${simId}`)
    } finally {
      setSaving(false)
    }
  }

  const card: React.CSSProperties = {
    background: C.surface, border: `1px solid ${C.border}`, borderRadius: C.radius,
    padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px',
  }

  const sectionTitle: React.CSSProperties = {
    fontSize: '13px', fontWeight: 600, color: C.text,
    paddingBottom: '12px', borderBottom: `1px solid ${C.border}`, margin: 0,
  }

  const kpiBox = (label: string, value: string, color?: string): React.JSX.Element => (
    <div style={{ padding: '12px 14px', borderRadius: C.radiusSm, background: C.bg, display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ fontSize: '11px', fontWeight: 500, color: C.muted }}>{label}</span>
      <span style={{ fontSize: '14px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: color ?? C.text }}>{value}</span>
    </div>
  )

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: C.bg }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 20, background: C.surface,
        borderBottom: `1px solid ${C.border}`, padding: '12px 24px',
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <button
            onClick={() => navigate('/profitability/simulations')}
            style={{
              width: '36px', height: '36px', borderRadius: '50%', border: `1px solid ${C.border}`,
              background: C.bg, cursor: 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: C.muted, flexShrink: 0,
            }}
          >
            <ArrowLeft size={16} weight="bold" />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {nom || 'Sans titre'}
            </h1>
            <p style={{ margin: 0, fontSize: '12px', color: C.muted }}>Calcul automatique — coûts, prix conseillés, point mort</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {isEdit && (
            <button
              onClick={() => navigate(`/profitability/simulations/${id}/analysis`)}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '8px 14px', borderRadius: C.radiusSm, border: `1px solid ${C.border}`,
                background: C.bg, fontSize: '13px', fontWeight: 500, color: C.text, cursor: 'pointer',
              }}
            >
              <ChartBar size={15} weight="bold" />
              Analyse avancée
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={saving || !nom.trim()}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '8px 16px', borderRadius: C.radiusSm, border: 'none',
              background: saving || !nom.trim() ? '#94a3b8' : C.primary,
              color: '#ffffff', fontSize: '13px', fontWeight: 600,
              cursor: saving || !nom.trim() ? 'not-allowed' : 'pointer',
              transition: 'background 0.15s',
            }}
          >
            <FloppyDisk size={15} weight="bold" />
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </header>

      <main style={{
        flex: 1, padding: '24px', maxWidth: '1200px', width: '100%', margin: '0 auto',
        display: 'grid', gridTemplateColumns: '1fr', gap: '20px', alignItems: 'start',
        boxSizing: 'border-box',
      }}
        className="sf-main"
      >
        <style>{`
          @media(min-width:1024px){.sf-main{grid-template-columns:7fr 5fr!important;}}
          .sf-numfield:focus{border-color:${C.primary}!important;}
        `}</style>

        {/* Gauche — Saisie */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* Section 1 — Hypothèses */}
          <div style={card}>
            <p style={sectionTitle}>1. Hypothèses commerciales</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 500, color: C.muted }}>Nom de la simulation *</span>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  style={{
                    padding: '10px 12px', borderRadius: C.radiusSm, border: `1.5px solid ${C.border}`,
                    background: C.bg, fontSize: '14px', outline: 'none', color: C.text,
                    transition: 'border-color 0.15s', boxSizing: 'border-box', width: '100%',
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = C.borderFocus }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = C.border }}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <NumberField label="Prix de vente unitaire (FCFA)" value={prixVente} onChange={setPrixVente} />
                <NumberField label="Volume mensuel estimé (unités)" value={quantite} onChange={setQuantite} />
              </div>
            </div>
          </div>

          {/* Section 2 — Coûts variables */}
          <div style={card}>
            <p style={sectionTitle}>2. Coûts variables (par unité)</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <NumberField label="Prix d'achat fournisseur (FCFA)" value={achat} onChange={setAchat} />
              <NumberField label="Transport & manutention (FCFA)" value={transport} onChange={setTransport} />
            </div>
          </div>

          {/* Section 3 — Coûts fixes */}
          <div style={card}>
            <p style={sectionTitle}>3. Coûts fixes mensuels</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <NumberField label="Loyer & entrepôt (FCFA)" value={loyer} onChange={setLoyer} />
              <NumberField label="Salaires & charges (FCFA)" value={salaires} onChange={setSalaires} />
            </div>
          </div>
        </div>

        {/* Droite — Résultats */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={card}>
            {/* Badge statut */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <p style={{ ...sectionTitle, borderBottom: 'none', paddingBottom: 0, margin: 0 }}>Résultats calculés</p>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600,
                background: results.status.bg, color: results.status.color,
              }}>
                <results.status.Icon size={13} weight="fill" />
                {results.status.label}
              </span>
            </div>

            {/* KPIs grille 2×2 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {kpiBox('Coût unitaire complet', formatFCFA(results.fullUnitCost))}
              {kpiBox('Bénéfice unitaire', formatFCFA(results.unitProfit), results.status.color)}
              {kpiBox('Marge nette', `${results.netMarginPct.toFixed(1)} %`)}
              {kpiBox('ROI mensuel', `${results.roiPct.toFixed(1)} %`, C.primary)}
            </div>

            {/* Prix conseillés */}
            <div style={{ paddingTop: '16px', borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: C.muted }}>Prix conseillés</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: C.muted }}>Plancher (marge 0 %)</span>
                <span style={{ fontSize: '13px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: C.text }}>{formatFCFA(results.floorPrice)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: C.radiusSm, background: C.primaryLight }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: C.primary }}>Recommandé (marge 20 %)</span>
                <span style={{ fontSize: '13px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: C.primary }}>{formatFCFA(results.recommendedPrice)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: C.muted }}>Premium (marge 30 %)</span>
                <span style={{ fontSize: '13px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: C.text }}>{formatFCFA(results.premiumPrice)}</span>
              </div>
            </div>

            {/* Point mort */}
            <div style={{ paddingTop: '16px', borderTop: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: C.muted }}>Point mort (seuil de rentabilité)</span>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '12px', color: C.muted }}>Volume minimum</span>
                <span style={{ fontSize: '20px', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: C.primary }}>
                  {results.breakEvenUnits !== null ? `${results.breakEvenUnits} u./mois` : 'Non atteint'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '12px', color: C.muted }}>CA minimum</span>
                <span style={{ fontSize: '14px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: C.text }}>
                  {results.breakEvenRevenue !== null ? formatFCFA(results.breakEvenRevenue) : '—'}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  )
}
