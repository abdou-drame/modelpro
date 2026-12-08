import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { profitabilityApi } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'
import UpgradePrompt from '@/components/UpgradePrompt'

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const fmtShort = (n: number) => {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M`
  if (Math.abs(n) >= 1_000)     return `${Math.round(n / 1_000)} k`
  return String(Math.round(n))
}

type Semaine = {
  semaine: string
  encaissementsPrevus: number
  decaissementsPrevus: number
  fluxNet: number
  soldeProjete: number
}

function labelSemaine(s: string, idx: number): string {
  if (s === 'en_retard') return 'En retard'
  if (s.includes('et_apres')) return `Sem. ${idx}+`
  return `Sem. ${idx}`
}

export default function TresoreriePage() {
  const { isPro } = usePermissions()
  const [soldeActuel, setSoldeActuel] = useState('')
  const [nbSemaines, setNbSemaines] = useState(8)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['tresorerie', soldeActuel, nbSemaines],
    queryFn: () =>
      profitabilityApi.getTresorerie({
        semaines: nbSemaines,
        soldeActuel: Number(soldeActuel) || 0,
      }).then((r) => r.data),
    enabled: isPro,
  })

  if (!isPro) return <UpgradePrompt feature="Trésorerie prévisionnelle" description="Visualisez vos encaissements et décaissements prévisionnels semaine par semaine." />

  const semaines: Semaine[] = data?.semaines ?? []
  const totalCreances = data?.totalCreances ?? 0
  const totalDettes = data?.totalDettesFournisseurs ?? 0
  const maxAbs = semaines.length > 0 ? Math.max(...semaines.map((s) => Math.max(Math.abs(s.encaissementsPrevus), Math.abs(s.decaissementsPrevus), 1))) : 1

  const minSolde = semaines.length > 0 ? Math.min(...semaines.map((s) => s.soldeProjete)) : 0
  const hasTension = minSolde < 0

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .tr-row:hover { background: #f8fafc; }
        .tr-row { transition: background 0.12s; }
        .tr-input:focus { border-color: var(--color-primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 10%, transparent); }
        @media(max-width:640px) { .tr-table-wrap { display:none; } .tr-cards { display:flex !important; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Trésorerie prévisionnelle</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            Encaissements et décaissements attendus par semaine
          </p>
        </div>
        <Link to="/profitability" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--color-primary)', textDecoration: 'none', fontWeight: 600 }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Santé financière
        </Link>
      </div>

      {/* Params */}
      <div style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', padding: '18px 20px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', marginBottom: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: '1 1 180px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '5px' }}>Solde actuel (FCFA)</label>
          <input
            className="tr-input"
            type="number"
            placeholder="0"
            value={soldeActuel}
            onChange={(e) => setSoldeActuel(e.target.value)}
            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', color: '#334155', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', transition: 'border-color 0.15s' }}
          />
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '5px' }}>Horizon</label>
          <select
            value={nbSemaines}
            onChange={(e) => setNbSemaines(Number(e.target.value))}
            style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', color: '#334155', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit', cursor: 'pointer' }}>
            <option value={4}>4 semaines</option>
            <option value={8}>8 semaines</option>
            <option value={12}>12 semaines</option>
            <option value={26}>26 semaines</option>
          </select>
        </div>
        <button onClick={() => refetch()}
          style={{ padding: '9px 20px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          Actualiser
        </button>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: '#94a3b8', fontSize: '14px' }}>Chargement…</div>
      ) : (
        <>
          {/* KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px,1fr))', gap: '12px', marginBottom: '16px' }}>
            {[
              { label: 'Créances clients (à encaisser)', value: totalCreances, bg: '#dcfce7', color: '#16a34a', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
              { label: 'Dettes fournisseurs (à décaisser)', value: totalDettes, bg: '#fee2e2', color: '#dc2626', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
              { label: 'Flux net prévisionnel total', value: totalCreances - totalDettes, bg: totalCreances >= totalDettes ? '#eff6ff' : '#fff7ed', color: totalCreances >= totalDettes ? '#2563eb' : '#ea580c', icon: 'M22 12h-4l-3 9L9 3l-3 9H2' },
            ].map(({ label, value, bg, color, icon }) => (
              <div key={label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg>
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: '0 0 3px', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#1e293b', fontVariantNumeric: 'tabular-nums' }}>{fmtFCFA(value)}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Tension alert */}
          {hasTension && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderRadius: '12px', background: '#fff7ed', border: '1px solid #fed7aa', marginBottom: '16px' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: '#c2410c' }}>
                Tension de trésorerie détectée — solde projeté négatif à certaines périodes. Vérifiez vos encaissements prioritaires.
              </p>
            </div>
          )}

          {/* Table — desktop */}
          <div className="tr-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  {['Période', 'Encaissements prévus', 'Décaissements prévus', 'Flux net', 'Solde projeté', 'Visualisation'].map((h) => (
                    <th key={h} style={{ textAlign: h === 'Visualisation' ? 'left' : 'right', padding: '12px 16px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>
                      {h === 'Période' ? <span style={{ textAlign: 'left', display: 'block' }}>{h}</span> : h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {semaines.map((s, idx) => {
                  const isNeg = s.soldeProjete < 0
                  const encPct = Math.round((s.encaissementsPrevus / maxAbs) * 100)
                  const decPct = Math.round((s.decaissementsPrevus / maxAbs) * 100)
                  return (
                    <tr key={s.semaine} className="tr-row" style={{ borderBottom: idx < semaines.length - 1 ? '1px solid #f8fafc' : 'none' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: '#334155' }}>
                        {labelSemaine(s.semaine, idx)}
                        {s.semaine === 'en_retard' && <span style={{ marginLeft: '6px', fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: '#fee2e2', color: '#dc2626', fontWeight: 700 }}>En retard</span>}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: '#16a34a', fontVariantNumeric: 'tabular-nums' }}>
                        {s.encaissementsPrevus > 0 ? `+ ${fmtShort(s.encaissementsPrevus)}` : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 600, color: '#dc2626', fontVariantNumeric: 'tabular-nums' }}>
                        {s.decaissementsPrevus > 0 ? `- ${fmtShort(s.decaissementsPrevus)}` : '—'}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: s.fluxNet >= 0 ? '#16a34a' : '#dc2626', fontVariantNumeric: 'tabular-nums' }}>
                        {s.fluxNet >= 0 ? '+' : ''}{fmtShort(s.fluxNet)}
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700, color: isNeg ? '#dc2626' : '#1e293b', fontVariantNumeric: 'tabular-nums' }}>
                        {fmtShort(s.soldeProjete)}
                      </td>
                      <td style={{ padding: '12px 16px', minWidth: '120px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <div style={{ height: '5px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: '#86efac', borderRadius: '100px', width: `${encPct}%` }} />
                          </div>
                          <div style={{ height: '5px', borderRadius: '100px', background: '#f1f5f9', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: '#fca5a5', borderRadius: '100px', width: `${decPct}%` }} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {semaines.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                      Aucune donnée pour la période sélectionnée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="tr-cards" style={{ display: 'none', flexDirection: 'column', gap: '8px' }}>
            {semaines.map((s, idx) => (
              <div key={s.semaine} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{labelSemaine(s.semaine, idx)}</span>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: s.soldeProjete < 0 ? '#dc2626' : '#1e293b', fontVariantNumeric: 'tabular-nums' }}>
                    Solde : {fmtShort(s.soldeProjete)}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '11px' }}>
                  <div>
                    <p style={{ margin: '0 0 2px', color: '#94a3b8' }}>Encaissements</p>
                    <p style={{ margin: 0, fontWeight: 700, color: '#16a34a' }}>{s.encaissementsPrevus > 0 ? `+${fmtShort(s.encaissementsPrevus)}` : '—'}</p>
                  </div>
                  <div>
                    <p style={{ margin: '0 0 2px', color: '#94a3b8' }}>Décaissements</p>
                    <p style={{ margin: 0, fontWeight: 700, color: '#dc2626' }}>{s.decaissementsPrevus > 0 ? `-${fmtShort(s.decaissementsPrevus)}` : '—'}</p>
                  </div>
                  <div>
                    <p style={{ margin: '0 0 2px', color: '#94a3b8' }}>Flux net</p>
                    <p style={{ margin: 0, fontWeight: 700, color: s.fluxNet >= 0 ? '#16a34a' : '#dc2626' }}>{s.fluxNet >= 0 ? '+' : ''}{fmtShort(s.fluxNet)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {semaines.length > 0 && (
            <p style={{ margin: '12px 0 0', fontSize: '11px', color: '#94a3b8', textAlign: 'center' }}>
              Basé sur les factures envoyées non payées et les bons de commande fournisseurs en cours · Les dates d'échéance manquantes sont traitées comme en retard
            </p>
          )}
        </>
      )}
    </div>
  )
}
