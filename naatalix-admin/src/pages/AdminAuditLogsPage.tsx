import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { backofficeApi } from '@/lib/adminApi'

interface AuditLog {
  id: number
  actorUserId: number | null
  actorType: 'staff' | 'company_user' | 'system' | 'webhook'
  companyId: number | null
  action: string
  objectType: string | null
  objectId: number | null
  resultat: 'succes' | 'echec'
  details: string | null
  ip: string | null
  createdAt: string
}

const ACTOR_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  staff:        { bg: '#ede9fe', color: '#5b21b6', label: 'Staff' },
  company_user: { bg: '#dbeafe', color: '#1e40af', label: 'Entreprise' },
  system:       { bg: '#f1f5f9', color: '#475569', label: 'Système' },
  webhook:      { bg: '#fef3c7', color: '#92400e', label: 'Webhook' },
}

const RESULTAT_STYLE: Record<string, { bg: string; color: string }> = {
  succes: { bg: '#d1fae5', color: '#065f46' },
  echec:  { bg: '#fee2e2', color: '#991b1b' },
}

function parseDetails(raw: string | null): string {
  if (!raw) return '—'
  try { return JSON.stringify(JSON.parse(raw), null, 2) }
  catch { return raw }
}

export default function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<number | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit', actionFilter, actorFilter, page],
    queryFn: () => backofficeApi.listAuditLogs({
      action: actionFilter || undefined,
      page,
      limit: 40,
    }),
  })

  const logs: AuditLog[] = data?.data ?? []
  const totalPages = data?.totalPages ?? 1

  function toggleExpand(id: number) {
    setExpanded(e => e === id ? null : id)
  }

  return (
    <>
      <style>{`
        .al-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:20px; flex-wrap:wrap; gap:12px; }
        .al-title { font-size:22px; font-weight:700; color:#0f172a; margin:0; }
        .al-filters { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
        .al-select { padding:7px 12px; border:1.5px solid #e9edf5; border-radius:8px; font-size:13px; color:#334155; background:#fff; }
        .al-search { padding:7px 12px; border:1.5px solid #e9edf5; border-radius:8px; font-size:13px; color:#334155; width:200px; outline:none; }
        .al-search:focus { border-color:#0d9488; }
        .al-info { font-size:13px; color:#64748b; margin-bottom:12px; }
        .al-table-wrap { background:#fff; border:1px solid #e9edf5; border-radius:12px; overflow:hidden; }
        .al-table { width:100%; border-collapse:collapse; }
        .al-table th { padding:10px 14px; text-align:left; font-size:11px; font-weight:700; color:#94a3b8; text-transform:uppercase; letter-spacing:.5px; background:#f8fafc; border-bottom:1px solid #e9edf5; white-space:nowrap; }
        .al-table td { padding:11px 14px; font-size:13px; color:#334155; border-bottom:1px solid #f1f5f9; vertical-align:top; }
        .al-table tr:last-child td { border-bottom:none; }
        .al-table tbody tr:hover { background:#fafbfc; }
        .al-row-main { cursor:pointer; }
        .al-row-detail { background:#f8fafc; }
        .al-action { font-family:monospace; font-size:12px; color:#0f172a; font-weight:600; }
        .al-obj { font-size:11px; color:#64748b; margin-top:2px; }
        .al-date { font-size:12px; color:#94a3b8; white-space:nowrap; }
        .al-ip { font-size:11px; color:#94a3b8; font-family:monospace; }
        .al-badge { display:inline-block; padding:2px 9px; border-radius:20px; font-size:11px; font-weight:600; }
        .al-detail-box { padding:4px 0 8px 0; }
        .al-detail-label { font-size:11px; font-weight:700; color:#94a3b8; text-transform:uppercase; margin-bottom:4px; letter-spacing:.5px; }
        .al-detail-pre { background:#1e293b; color:#e2e8f0; padding:10px 14px; border-radius:8px; font-family:monospace; font-size:12px; white-space:pre-wrap; word-break:break-all; margin:0; }
        .al-chevron { transition:transform .2s; display:inline-block; }
        .al-chevron-open { transform:rotate(90deg); }
        .al-pag { display:flex; align-items:center; justify-content:center; gap:12px; padding:16px; }
        .al-pag-btn { padding:6px 14px; border:1.5px solid #e9edf5; border-radius:7px; background:#fff; cursor:pointer; font-size:13px; color:#334155; }
        .al-pag-btn:disabled { opacity:.4; cursor:not-allowed; }
        .al-pag-info { font-size:13px; color:#64748b; }
        .al-empty { text-align:center; padding:60px; color:#94a3b8; }
        .al-skeleton { height:48px; background:#f1f5f9; border-bottom:1px solid #e9edf5; }
        @media(max-width:768px) {
          .al-table th:nth-child(4),.al-table td:nth-child(4),
          .al-table th:nth-child(5),.al-table td:nth-child(5) { display:none; }
          .al-search { width:140px; }
        }
      `}</style>

      <div className="al-header">
        <h1 className="al-title">Journal d'audit</h1>
        <div className="al-filters">
          <input
            className="al-search"
            placeholder="Filtrer par action…"
            value={actionFilter}
            onChange={e => { setActionFilter(e.target.value); setPage(1) }}
          />
          <select className="al-select" value={actorFilter} onChange={e => { setActorFilter(e.target.value); setPage(1) }}>
            <option value="">Tous acteurs</option>
            <option value="staff">Staff</option>
            <option value="company_user">Entreprise</option>
            <option value="system">Système</option>
            <option value="webhook">Webhook</option>
          </select>
        </div>
      </div>

      {data && <div className="al-info">{data.total} entrées au total</div>}

      <div className="al-table-wrap">
        <table className="al-table">
          <thead>
            <tr>
              <th></th>
              <th>Horodatage</th>
              <th>Action</th>
              <th>Acteur</th>
              <th>Résultat</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && [0,1,2,3,4,5].map(i => (
              <tr key={i}><td colSpan={6}><div className="al-skeleton" /></td></tr>
            ))}
            {!isLoading && logs.length === 0 && (
              <tr><td colSpan={6}><div className="al-empty">Aucune entrée trouvée</div></td></tr>
            )}
            {logs
              .filter(l => !actorFilter || l.actorType === actorFilter)
              .flatMap(l => {
                const isOpen = expanded === l.id
                const actorStyle = ACTOR_STYLE[l.actorType] ?? { bg: '#f1f5f9', color: '#475569', label: l.actorType }
                const resStyle = RESULTAT_STYLE[l.resultat] ?? { bg: '#f1f5f9', color: '#475569' }
                const hasDetail = !!l.details || !!l.objectType
                const rows = []

                rows.push(
                  <tr key={l.id} className="al-row-main" onClick={() => hasDetail && toggleExpand(l.id)}>
                    <td style={{ width: 24, color: '#94a3b8' }}>
                      {hasDetail && (
                        <svg className={`al-chevron${isOpen ? ' al-chevron-open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                      )}
                    </td>
                    <td><span className="al-date">{new Date(l.createdAt).toLocaleString('fr-FR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit', second:'2-digit' })}</span></td>
                    <td>
                      <span className="al-action">{l.action}</span>
                      {l.companyId && <div className="al-obj">Ent. #{l.companyId}</div>}
                    </td>
                    <td>
                      <span className="al-badge" style={{ background: actorStyle.bg, color: actorStyle.color }}>
                        {actorStyle.label}
                        {l.actorUserId && ` #${l.actorUserId}`}
                      </span>
                    </td>
                    <td>
                      <span className="al-badge" style={{ background: resStyle.bg, color: resStyle.color }}>
                        {l.resultat === 'succes' ? 'Succès' : 'Échec'}
                      </span>
                    </td>
                    <td><span className="al-ip">{l.ip ?? '—'}</span></td>
                  </tr>
                )

                if (isOpen && hasDetail) {
                  rows.push(
                    <tr key={`${l.id}-detail`} className="al-row-detail">
                      <td />
                      <td colSpan={5}>
                        <div className="al-detail-box">
                          {l.objectType && (
                            <div style={{ marginBottom: 8 }}>
                              <div className="al-detail-label">Objet</div>
                              <span style={{ fontSize: 13, color: '#334155' }}>{l.objectType}{l.objectId ? ` #${l.objectId}` : ''}</span>
                            </div>
                          )}
                          {l.details && (
                            <>
                              <div className="al-detail-label">Détails</div>
                              <pre className="al-detail-pre">{parseDetails(l.details)}</pre>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                }

                return rows
              })
            }
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="al-pag">
            <button className="al-pag-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Précédent</button>
            <span className="al-pag-info">Page {page} / {totalPages}</span>
            <button className="al-pag-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Suivant</button>
          </div>
        )}
      </div>
    </>
  )
}
