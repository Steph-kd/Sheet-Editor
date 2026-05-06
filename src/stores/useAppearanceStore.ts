import { create } from 'zustand'

const TOPBAR_BG_KEY = 'topbar_bg_color'
const DEFAULT_TOPBAR_BG = '#e5e8e8'

function getStoredTopbarBg(): string {
  try {
    return localStorage.getItem(TOPBAR_BG_KEY) || DEFAULT_TOPBAR_BG
  } catch {
    return DEFAULT_TOPBAR_BG
  }
}

interface AppearanceState {
  topbarBg: string
  setTopbarBg: (color: string) => void
}

export const useAppearanceStore = create<AppearanceState>((set) => ({
  topbarBg: getStoredTopbarBg(),
  setTopbarBg: (color: string) => {
    set({ topbarBg: color })
    try {
      localStorage.setItem(TOPBAR_BG_KEY, color)
    } catch {}
  },
}))
