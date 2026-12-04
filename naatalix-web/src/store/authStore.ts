import { create } from 'zustand'
import type { CompanyUser, Company } from '@/lib/api'

interface AuthState {
  token: string | null
  user: CompanyUser | null
  company: Company | null
  setAuth: (token: string, user: CompanyUser, company?: Company) => void
  refreshCompany: (company: Company) => void
  refreshUser: (patch: Partial<CompanyUser>) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem('naatalix_token'),
  user: (() => {
    try { return JSON.parse(localStorage.getItem('naatalix_user') ?? 'null') } catch { return null }
  })(),
  company: (() => {
    try { return JSON.parse(localStorage.getItem('naatalix_company') ?? 'null') } catch { return null }
  })(),

  setAuth: (token, user, company) => {
    localStorage.setItem('naatalix_token', token)
    localStorage.setItem('naatalix_user', JSON.stringify(user))
    if (company) localStorage.setItem('naatalix_company', JSON.stringify(company))
    set({ token, user, company: company ?? null })
  },

  refreshCompany: (company: Company) => {
    localStorage.setItem('naatalix_company', JSON.stringify(company))
    set({ company })
  },

  refreshUser: (patch: Partial<CompanyUser>) => {
    set((state) => {
      const updated = state.user ? { ...state.user, ...patch } : state.user
      if (updated) localStorage.setItem('naatalix_user', JSON.stringify(updated))
      return { user: updated }
    })
  },

  logout: () => {
    localStorage.removeItem('naatalix_token')
    localStorage.removeItem('naatalix_user')
    localStorage.removeItem('naatalix_company')
    set({ token: null, user: null, company: null })
  },
}))
