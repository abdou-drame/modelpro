import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { productsApi } from '@/lib/api'
import type { Product } from '@/lib/api'
import { usePermissions } from '@/hooks/usePermissions'

const fmtFCFA = (n: number) =>
  `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

const EMPTY_FORM: Partial<Product> = {
  nom: '', reference: '', type: 'produit', categorie: '',
  prixUnitaire: 0, tauxTaxe: 0, unite: '', statut: 'actif', disponible: true,
}

type FilterType = '' | 'produit' | 'service'
type FilterStatut = '' | 'actif' | 'inactif'

const TYPE_FILTERS: { id: FilterType; label: string }[] = [
  { id: '', label: 'Tous' },
  { id: 'produit', label: 'Produits' },
  { id: 'service', label: 'Services' },
]
const STATUT_FILTERS: { id: FilterStatut; label: string }[] = [
  { id: '', label: 'Tous statuts' },
  { id: 'actif', label: 'Actifs' },
  { id: 'inactif', label: 'Inactifs' },
]

export default function ProductsListPage() {
  const { canWriteCommercial } = usePermissions()
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<FilterType>('')
  const [filterStatut, setFilterStatut] = useState<FilterStatut>('')
  const [showModal, setShowModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [form, setForm] = useState<Partial<Product>>(EMPTY_FORM)

  const { data, isLoading } = useQuery({
    queryKey: ['products', filterType, filterStatut],
    queryFn: () =>
      productsApi.list({ limit: 300, type: filterType || undefined, statut: filterStatut || undefined })
        .then((r) => r.data),
  })

  const products: Product[] = data?.data ?? []

  const filtered = useMemo(() => {
    if (!search.trim()) return products
    const q = search.toLowerCase()
    return products.filter(
      (p) => p.nom.toLowerCase().includes(q) ||
        (p.reference ?? '').toLowerCase().includes(q) ||
        (p.categorie ?? '').toLowerCase().includes(q),
    )
  }, [products, search])

  const nbTotal    = products.length
  const nbProduits = products.filter((p) => p.type === 'produit').length
  const nbServices = products.filter((p) => p.type === 'service').length
  const nbActifs   = products.filter((p) => p.statut === 'actif').length

  const invalidate = () => qc.invalidateQueries({ queryKey: ['products'] })
  const closeModal = () => { setShowModal(false); setEditingProduct(null) }

  const createMutation = useMutation({
    mutationFn: (data: Partial<Product>) => productsApi.create(data),
    onSuccess: () => { invalidate(); closeModal() },
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Product> }) => productsApi.update(id, data),
    onSuccess: () => { invalidate(); closeModal() },
  })

  const handleExport = async () => {
    try {
      const res = await productsApi.export()
      const url = URL.createObjectURL(res.data as Blob)
      const a = document.createElement('a'); a.href = url; a.download = 'produits.csv'; a.click()
      URL.revokeObjectURL(url)
    } catch { alert('Erreur lors de l\'export.') }
  }

  const openAdd = () => { setEditingProduct(null); setForm(EMPTY_FORM); setShowModal(true) }
  const openEdit = (p: Product) => {
    setEditingProduct(p)
    setForm({ nom: p.nom, reference: p.reference ?? '', type: p.type, categorie: p.categorie ?? '',
      prixUnitaire: p.prixUnitaire, tauxTaxe: p.tauxTaxe, unite: p.unite ?? '', statut: p.statut, disponible: p.disponible })
    setShowModal(true)
  }
  const submit = () => {
    if (!form.nom?.trim()) return
    if (editingProduct) updateMutation.mutate({ id: editingProduct.id, data: form })
    else createMutation.mutate(form)
  }
  const busy = createMutation.isPending || updateMutation.isPending
  const prixTTC = (form.prixUnitaire ?? 0) * (1 + (form.tauxTaxe ?? 0) / 100)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, fontFamily: 'var(--font-sans)', padding: 'clamp(12px,3vw,24px)' }}>
      <style>{`
        .pl-row:hover { background: #f8fafc; }
        .pl-row { transition: background 0.12s; cursor: default; }
        .pl-filter { transition: all 0.15s; border: none; cursor: pointer; flex-shrink: 0; }
        .pl-input { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; font-size: 13px; color: #334155; outline: none; box-sizing: border-box; font-family: inherit; transition: border-color 0.15s; }
        .pl-input:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent); }
        .pl-select { width: 100%; padding: 9px 12px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; font-size: 13px; color: #334155; outline: none; box-sizing: border-box; font-family: inherit; transition: border-color 0.15s; }
        .pl-select:focus { border-color: var(--color-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 12%, transparent); }
        .pl-toggle { border: 1.5px solid #e2e8f0; background: #fff; cursor: pointer; border-radius: 8px; padding: 7px 14px; font-size: 12px; font-weight: 600; color: #64748b; transition: all 0.15s; }
        .pl-toggle.on { background: var(--color-primary); border-color: var(--color-primary); color: #fff; }
        .pl-filter-group { overflow-x: auto; scrollbar-width: none; flex-shrink: 0; }
        .pl-filter-group::-webkit-scrollbar { display: none; }
        @media(max-width:640px) { .pl-table-wrap { display:none; } .pl-cards { display:flex !important; } }
        @media(max-width:480px) { .pl-new-btn { width:100%; justify-content:center; } }
        .pl-modal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        @media(max-width:400px) { .pl-modal-grid { grid-template-columns: 1fr; } }
      `}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(17px,4vw,20px)', fontWeight: 800, color: '#1e293b' }}>Catalogue produits</h1>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
            {nbTotal} article{nbTotal > 1 ? 's' : ''} · {nbActifs} actif{nbActifs > 1 ? 's' : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={handleExport}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '12px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
            <svg width="13" height="13" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            Exporter
          </button>
          {canWriteCommercial && (
            <button
              onClick={openAdd}
              className="pl-new-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 18px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Nouveau produit
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Total', value: nbTotal, bg: '#f0f4ff', color: '#5f5ba4',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg> },
          { label: 'Produits', value: nbProduits, bg: '#eff6ff', color: '#3b82f6',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg> },
          { label: 'Services', value: nbServices, bg: '#fdf4ff', color: '#a855f7',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg> },
          { label: 'Actifs', value: nbActifs, bg: '#dcfce7', color: '#16a34a',
            icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: s.bg, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {s.icon}
            </div>
            <div>
              <p style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{s.value}</p>
              <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '14px' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher nom, référence, catégorie…"
            className="pl-input"
            style={{ paddingLeft: '32px' }}
          />
        </div>
        <div className="pl-filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {TYPE_FILTERS.map((f) => (
            <button key={f.id} className="pl-filter"
              onClick={() => setFilterType(f.id)}
              style={{ padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, background: filterType === f.id ? '#fff' : 'transparent', color: filterType === f.id ? 'var(--color-primary)' : '#94a3b8', boxShadow: filterType === f.id ? '0 1px 4px rgba(0,0,0,.08)' : 'none' }}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="pl-filter-group" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '12px', background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
          {STATUT_FILTERS.map((f) => (
            <button key={f.id} className="pl-filter"
              onClick={() => setFilterStatut(f.id)}
              style={{ padding: '5px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, background: filterStatut === f.id ? '#fff' : 'transparent', color: filterStatut === f.id ? 'var(--color-primary)' : '#94a3b8', boxShadow: filterStatut === f.id ? '0 1px 4px rgba(0,0,0,.08)' : 'none' }}>
              {f.label}
            </button>
          ))}
        </div>
        <span style={{ fontSize: '12px', color: '#94a3b8', marginLeft: 'auto', whiteSpace: 'nowrap' }}>{filtered.length} résultat{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table (desktop) */}
      <div className="pl-table-wrap" style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,.04)', overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: '48px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' }}>Chargement…</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" strokeWidth="1.5" style={{ display: 'inline-block', marginBottom: '12px' }}><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
            <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#334155' }}>Aucun produit trouvé</p>
            {canWriteCommercial && !search && (
              <button onClick={openAdd} style={{ marginTop: '10px', fontSize: '12px', color: 'var(--color-primary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
                + Créer le premier produit
              </button>
            )}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e9edf5' }}>
                {['Nom', 'Référence', 'Type', 'Catégorie', 'Prix HT', 'TVA', 'Prix TTC', 'Statut', ...(canWriteCommercial ? [''] : [])].map((h, i) => (
                  <th key={i} style={{ padding: '10px 16px', textAlign: i >= 4 && i <= 6 ? 'right' : 'left', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const ttc = p.prixUnitaire * (1 + p.tauxTaxe / 100)
                return (
                  <tr key={p.id} className="pl-row">
                    <td style={{ padding: '12px 16px' }}>
                      <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{p.nom}</p>
                      {p.unite && <p style={{ margin: '1px 0 0', fontSize: '11px', color: '#94a3b8' }}>unité : {p.unite}</p>}
                    </td>
                    <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: '11px', color: '#94a3b8' }}>{p.reference ?? '—'}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: p.type === 'service' ? '#ede9fe' : '#f1f5f9', color: p.type === 'service' ? '#7c3aed' : '#64748b' }}>
                        {p.type === 'service' ? 'Service' : 'Produit'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8' }}>{p.categorie ?? '—'}</td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtFCFA(p.prixUnitaire)}</td>
                    <td style={{ padding: '12px 16px', fontSize: '12px', color: '#94a3b8', textAlign: 'right' }}>{p.tauxTaxe}%</td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: 700, color: '#1e293b', textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtFCFA(ttc)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '100px', fontSize: '11px', fontWeight: 700, background: p.statut === 'actif' ? '#dcfce7' : '#f1f5f9', color: p.statut === 'actif' ? '#16a34a' : '#94a3b8' }}>
                        {p.statut === 'actif' ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    {canWriteCommercial && (
                      <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                        <button
                          onClick={() => openEdit(p)}
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', color: '#64748b' }}
                          title="Modifier">
                          <svg width="13" height="13" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards (mobile) */}
      <div className="pl-cards" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
        {isLoading ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Chargement…</p>
        ) : filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '24px 0' }}>Aucun produit</p>
        ) : filtered.map((p) => {
          const ttc = p.prixUnitaire * (1 + p.tauxTaxe / 100)
          return (
            <div key={p.id}
              style={{ background: '#fff', border: '1px solid #e9edf5', borderRadius: '14px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 3px rgba(0,0,0,.04)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>{p.nom}</span>
                  <span style={{ padding: '2px 8px', borderRadius: '100px', fontSize: '10px', fontWeight: 700, background: p.statut === 'actif' ? '#dcfce7' : '#f1f5f9', color: p.statut === 'actif' ? '#16a34a' : '#94a3b8' }}>{p.statut === 'actif' ? 'Actif' : 'Inactif'}</span>
                </div>
                <p style={{ margin: 0, fontSize: '11px', color: '#94a3b8' }}>
                  {p.reference ?? '—'} · {fmtFCFA(p.prixUnitaire)} HT · {fmtFCFA(ttc)} TTC
                </p>
              </div>
              {canWriteCommercial && (
                <button onClick={() => openEdit(p)}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', color: '#64748b', flexShrink: 0 }}>
                  <svg width="13" height="13" viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg>
                </button>
              )}
            </div>
          )
        })}
      </div>

      {/* Modal créer / modifier */}
      {showModal && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: '20px' }}>
          <div style={{ background: '#fff', borderRadius: '20px', boxShadow: '0 20px 60px rgba(0,0,0,.18)', width: '100%', maxWidth: '520px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Modal header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px 16px', borderBottom: '1px solid #e9edf5' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#1e293b' }}>{editingProduct ? 'Modifier le produit' : 'Nouveau produit'}</h2>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#94a3b8' }}>{editingProduct ? 'Modifiez les informations du produit' : 'Ajoutez un article à votre catalogue'}</p>
              </div>
              <button
                onClick={closeModal}
                style={{ width: '32px', height: '32px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '16px', flexShrink: 0 }}>
                ×
              </button>
            </div>

            {/* Modal body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Nom */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Nom *</label>
                <input className="pl-input" value={form.nom ?? ''} onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))} placeholder="Nom du produit ou service" />
              </div>

              {/* Type + Référence */}
              <div className="pl-modal-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Type</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {(['produit', 'service'] as const).map((t) => (
                      <button key={t} type="button"
                        className={`pl-toggle${form.type === t ? ' on' : ''}`}
                        onClick={() => setForm((f) => ({ ...f, type: t }))}>
                        {t === 'produit' ? 'Produit' : 'Service'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Référence</label>
                  <input className="pl-input" value={form.reference ?? ''} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder="SKU, code interne…" />
                </div>
              </div>

              {/* Catégorie + Unité */}
              <div className="pl-modal-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Catégorie</label>
                  <input className="pl-input" value={form.categorie ?? ''} onChange={(e) => setForm((f) => ({ ...f, categorie: e.target.value }))} placeholder="Informatique, Textile…" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Unité</label>
                  <input className="pl-input" value={form.unite ?? ''} onChange={(e) => setForm((f) => ({ ...f, unite: e.target.value }))} placeholder="pièce, kg, heure…" />
                </div>
              </div>

              {/* Prix HT + TVA */}
              <div className="pl-modal-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Prix unitaire HT (FCFA)</label>
                  <input type="number" min={0} className="pl-input" value={form.prixUnitaire ?? 0}
                    onChange={(e) => setForm((f) => ({ ...f, prixUnitaire: Number(e.target.value) }))}
                    style={{ textAlign: 'right' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Taux TVA (%)</label>
                  <input type="number" min={0} max={100} step={0.5} className="pl-input" value={form.tauxTaxe ?? 0}
                    onChange={(e) => setForm((f) => ({ ...f, tauxTaxe: Number(e.target.value) }))}
                    style={{ textAlign: 'right' }} />
                </div>
              </div>

              {/* Prix TTC calculé */}
              <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Prix TTC estimé</span>
                <span style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b' }}>{fmtFCFA(prixTTC)}</span>
              </div>

              {/* Statut + Disponible */}
              <div className="pl-modal-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>Statut</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {(['actif', 'inactif'] as const).map((s) => (
                      <button key={s} type="button"
                        className={`pl-toggle${form.statut === s ? ' on' : ''}`}
                        onClick={() => setForm((f) => ({ ...f, statut: s }))}>
                        {s === 'actif' ? 'Actif' : 'Inactif'}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 500, color: '#475569' }}>
                    <input
                      type="checkbox"
                      checked={form.disponible ?? true}
                      onChange={(e) => setForm((f) => ({ ...f, disponible: e.target.checked }))}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary)', cursor: 'pointer' }}
                    />
                    Disponible à la vente
                  </label>
                </div>
              </div>
            </div>

            {/* Modal footer */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', padding: '16px 24px', borderTop: '1px solid #e9edf5' }}>
              <button onClick={closeModal}
                style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                Annuler
              </button>
              <button
                onClick={submit}
                disabled={busy || !form.nom?.trim()}
                style={{ padding: '9px 22px', borderRadius: '10px', border: 'none', background: 'var(--color-primary)', color: '#fff', fontSize: '13px', fontWeight: 700, cursor: busy || !form.nom?.trim() ? 'not-allowed' : 'pointer', opacity: busy || !form.nom?.trim() ? 0.6 : 1, display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                {busy ? 'Enregistrement…' : editingProduct ? (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><polyline points="20 6 9 17 4 12"/></svg>
                    Modifier
                  </>
                ) : (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    Créer le produit
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
