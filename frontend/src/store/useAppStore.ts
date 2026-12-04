import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChatMessage, User } from '../services/types'

export type Quality = 'high' | 'low'
export interface Toast { id: number; message: string; tone: 'info' | 'success' | 'error' | 'badge' }

interface AppState {
  theme: 'night' | 'day'
  quality: Quality
  introSeen: boolean
  tutorialSeen: boolean
  user: User | null
  authChecked: boolean
  toasts: Toast[]
  chat: ChatMessage[]
  auraOpen: boolean
  toggleTheme: () => void
  setQuality: (q: Quality) => void
  setIntroSeen: (v: boolean) => void
  setTutorialSeen: (v: boolean) => void
  setUser: (u: User | null) => void
  setAuthChecked: (v: boolean) => void
  notify: (message: string, tone?: Toast['tone']) => void
  dismiss: (id: number) => void
  pushChat: (m: ChatMessage) => void
  clearChat: () => void
  setAuraOpen: (v: boolean) => void
}

let toastId = 0

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'night',
      quality: 'high',
      introSeen: false,
      tutorialSeen: false,
      user: null,
      authChecked: false,
      toasts: [],
      chat: [],
      auraOpen: false,
      toggleTheme: () => set((s) => ({ theme: s.theme === 'night' ? 'day' : 'night' })),
      setQuality: (quality) => set({ quality }),
      setIntroSeen: (introSeen) => set({ introSeen }),
      setTutorialSeen: (tutorialSeen) => set({ tutorialSeen }),
      setUser: (user) => set({ user }),
      setAuthChecked: (authChecked) => set({ authChecked }),
      notify: (message, tone = 'info') => {
        const id = ++toastId
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }))
        setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), tone === 'badge' ? 6000 : 4000)
      },
      dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      pushChat: (m) => set((s) => ({ chat: [...s.chat.slice(-40), m] })),
      clearChat: () => set({ chat: [] }),
      setAuraOpen: (auraOpen) => set({ auraOpen }),
    }),
    {
      name: 'h2046-preferences',
      // Historique local de la conversation et préférences ; jamais de données sensibles
      partialize: (s) => ({ theme: s.theme, quality: s.quality, introSeen: s.introSeen, tutorialSeen: s.tutorialSeen, chat: s.chat }),
    },
  ),
)
