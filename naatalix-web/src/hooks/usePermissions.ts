import { useAuthStore } from '@/store/authStore'

type CompanyRole = 'admin' | 'manager' | 'commercial' | 'finance' | 'stock' | 'readonly'

export function usePermissions() {
  const user    = useAuthStore((s) => s.user)
  const company = useAuthStore((s) => s.company)

  const companyRole = user?.companyRole as CompanyRole | null | undefined
  const planCode: string = (company as any)?.subscription?.plan?.code ?? 'essentiel'

  const sub           = (company as any)?.subscription
  const subStatut: string    = sub?.statut ?? 'actif'
  const dateFinEssai: string | null = sub?.dateFinEssai ?? null

  const isPro      = planCode === 'pro' || planCode === 'business'
  const isBusiness = planCode === 'business'

  const isTrialing = subStatut === 'essai'
  const isExpired  = subStatut === 'expire' || subStatut === 'suspendu' || subStatut === 'annule'

  const daysLeftInTrial = (() => {
    if (!isTrialing || !dateFinEssai) return 0
    const diff = new Date(dateFinEssai).getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  })()

  // Écriture commerciale : clients, devis, commandes, factures
  const canWriteCommercial =
    companyRole === 'admin' || companyRole === 'manager' || companyRole === 'commercial'

  // Écriture stock / fournisseurs / bons de commande
  const canWriteStock =
    companyRole === 'admin' || companyRole === 'manager' || companyRole === 'stock'

  // Admin uniquement (membres, paramètres entreprise)
  const isAdmin = companyRole === 'admin'

  return {
    isPro, isBusiness,
    isTrialing, isExpired, daysLeftInTrial,
    canWriteCommercial, canWriteStock, isAdmin,
    companyRole, planCode,
  }
}
