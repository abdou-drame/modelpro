import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeId = 'default' | 'taupe' | 'olive' | 'salmon' | 'mono' | 'teal'

export interface Theme {
  id: ThemeId
  name: string
  primary: string
  sidebarBg: string
}

export const THEMES: Theme[] = [
  { id: 'default', name: 'Dusty Grape',  primary: '#5f5ba4', sidebarBg: '#17161d' },
  { id: 'taupe',   name: 'Taupe',        primary: '#9d8062', sidebarBg: '#1f1a14' },
  { id: 'olive',   name: 'Olive Leaf',   primary: '#90aa55', sidebarBg: '#1d2211' },
  { id: 'salmon',  name: 'Sweet Salmon', primary: '#e82f17', sidebarBg: '#2e0905' },
  { id: 'mono',    name: 'Monochrome',   primary: '#374151', sidebarBg: '#111827' },
  { id: 'teal',    name: 'Teal Reef',    primary: '#0d9488', sidebarBg: '#022c29' },
]

interface ThemeState {
  themeId: ThemeId
  sidebarCollapsed: boolean
  mobileSidebarOpen: boolean
  setTheme: (id: ThemeId) => void
  toggleSidebar: () => void
  setSidebarCollapsed: (v: boolean) => void
  toggleMobileSidebar: () => void
  setMobileSidebarOpen: (v: boolean) => void
}

const applyTheme = (id: ThemeId) => {
  const root = document.documentElement
  if (id === 'default') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', id)
  }
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: 'default',
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      setTheme: (id) => {
        applyTheme(id)
        set({ themeId: id })
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      toggleMobileSidebar: () => set((s) => ({ mobileSidebarOpen: !s.mobileSidebarOpen })),
      setMobileSidebarOpen: (v) => set({ mobileSidebarOpen: v }),
    }),
    {
      name: 'naatalix-theme',
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.themeId)
      },
    }
  )
)
