import { create } from 'zustand'

function decodeJwt(token: string): Record<string, unknown> {
  try {
    const b64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(b64)) as Record<string, unknown>
  } catch {
    return {}
  }
}

interface AdminAuthState {
  token: string | null
  platformRole: string | null
  staffName: string | null
  setToken: (token: string) => void
  clearToken: () => void
}

export const useAdminAuthStore = create<AdminAuthState>((set) => {
  const stored = localStorage.getItem('naatalix_admin_token')
  let initRole: string | null = null
  let initName: string | null = null
  if (stored) {
    const p = decodeJwt(stored)
    initRole = typeof p.platformRole === 'string' ? p.platformRole : null
    initName = typeof p.nom === 'string' ? p.nom : null
  }
  return {
    token: stored,
    platformRole: initRole,
    staffName: initName,
    setToken: (token: string) => {
      localStorage.setItem('naatalix_admin_token', token)
      const p = decodeJwt(token)
      set({
        token,
        platformRole: typeof p.platformRole === 'string' ? p.platformRole : null,
        staffName: typeof p.nom === 'string' ? p.nom : null,
      })
    },
    clearToken: () => {
      localStorage.removeItem('naatalix_admin_token')
      set({ token: null, platformRole: null, staffName: null })
    },
  }
})
