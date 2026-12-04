import { create } from 'zustand'

export type Vec3 = [number, number, number]
export interface FlyTo { position: Vec3; target: Vec3 }
export type MoveDir = 'forward' | 'back' | 'left' | 'right' | 'zoomIn' | 'zoomOut' | 'rotateLeft' | 'rotateRight'

export const OVERVIEW: FlyTo = { position: [0, 58, 78], target: [0, 0, 0] }

interface MuseumState {
  selected: string | null
  hovered: string | null
  flyTo: FlyTo | null
  pendingMove: MoveDir | null
  camera: { x: number; z: number; angle: number }
  select: (slug: string | null) => void
  hover: (slug: string | null) => void
  fly: (f: FlyTo | null) => void
  move: (d: MoveDir | null) => void
  setCamera: (c: { x: number; z: number; angle: number }) => void
}

export const useMuseumStore = create<MuseumState>((set) => ({
  selected: null,
  hovered: null,
  flyTo: null,
  pendingMove: null,
  camera: { x: 0, z: 78, angle: 0 },
  select: (selected) => set({ selected }),
  hover: (hovered) => set({ hovered }),
  fly: (flyTo) => set({ flyTo }),
  move: (pendingMove) => set({ pendingMove }),
  setCamera: (camera) => set({ camera }),
}))

/** Point de vue cinématique devant un bâtiment (à mi-chemin du centre). */
export function viewForBuilding(x: number, z: number, close = false): FlyTo {
  const len = Math.hypot(x, z) || 1
  const nx = x / len
  const nz = z / len
  const dist = close ? 9 : 24
  return {
    position: [x - nx * dist, close ? 4 : 14, z - nz * dist],
    target: [x, close ? 4 : 6, z],
  }
}
