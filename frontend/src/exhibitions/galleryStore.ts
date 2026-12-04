import { create } from 'zustand'
import { stepIndex } from './galleryLayout'

export type WalkDir = 'forward' | 'back' | 'left' | 'right' | null

interface GalleryState {
  count: number
  /** Exposition présentée (null = vue d'ensemble depuis l'entrée). */
  focus: number | null
  hovered: number | null
  /** Visite guidée automatique. */
  touring: boolean
  walk: WalkDir
  /** Incrémenté pour demander un retour à l'entrée. */
  resetTick: number
  setCount: (n: number) => void
  setFocus: (i: number | null) => void
  next: () => void
  prev: () => void
  setHovered: (i: number | null) => void
  setTouring: (t: boolean) => void
  setWalk: (d: WalkDir) => void
  overview: () => void
  reset: () => void
}

export const useGalleryStore = create<GalleryState>((set, get) => ({
  count: 0,
  focus: null,
  hovered: null,
  touring: false,
  walk: null,
  resetTick: 0,
  setCount: (count) => set({ count }),
  setFocus: (focus) => set({ focus }),
  next: () => set({ focus: stepIndex(get().focus, 1, get().count) }),
  prev: () => set({ focus: stepIndex(get().focus, -1, get().count) }),
  setHovered: (hovered) => set({ hovered }),
  setTouring: (touring) => set(touring && get().focus === null ? { touring, focus: 0 } : { touring }),
  setWalk: (walk) => set({ walk }),
  overview: () => set((s) => ({ focus: null, touring: false, resetTick: s.resetTick + 1 })),
  reset: () => set({ focus: null, hovered: null, touring: false, walk: null, count: 0 }),
}))
