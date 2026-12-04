/**
 * Plan d'une salle d'exposition : une galerie rectangulaire que l'on parcourt
 * de l'entrée (z positif) vers l'abside (z négatif), où se trouvent l'œuvre
 * centrale et le portail vers la salle suivante.
 *
 *            portail (salle suivante)
 *        ┌──────────[====]──────────┐  z = -length/2
 *        │       œuvre centrale     │  ← abside
 *        │ [baie 4]        [baie 5] │
 *        │ [baie 2]        [baie 3] │  ← travées : baies alternées gauche / droite
 *        │ [baie 0]        [baie 1] │
 *        │          entrée          │  z = +length/2
 *        └──────────────────────────┘
 *
 * Fonction pure (sans Three.js) : elle est testée unitairement.
 */
export type Vec3 = [number, number, number]

export interface Bay {
  index: number
  side: 'left' | 'right'
  /** Position du socle (au sol). */
  position: Vec3
  /** Rotation Y pour que l'exposition fasse face à l'allée centrale. */
  rotationY: number
  /** Point de vue de la caméra pour présenter cette exposition. */
  view: { position: Vec3; target: Vec3 }
}

export interface GalleryLayout {
  width: number
  length: number
  height: number
  bays: Bay[]
  entranceView: { position: Vec3; target: Vec3 }
  centerpiece: Vec3
  portal: Vec3
  /** Limites de déplacement de la caméra (à l'intérieur des murs). */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
}

export const BAY_SPACING = 7
export const HALL_WIDTH = 15
const ENTRANCE_DEPTH = 9
const APSE_DEPTH = 13
const WALL_INSET = 2.4
const VIEW_DISTANCE = 6.6

export function computeGalleryLayout(count: number, height = 7): GalleryLayout {
  const rows = Math.max(1, Math.ceil(count / 2))
  const width = HALL_WIDTH
  const length = ENTRANCE_DEPTH + rows * BAY_SPACING + APSE_DEPTH
  const front = length / 2
  const xWall = width / 2 - WALL_INSET

  const bays: Bay[] = Array.from({ length: count }, (_, index) => {
    const side = index % 2 === 0 ? 'left' : 'right'
    const row = Math.floor(index / 2)
    const z = front - ENTRANCE_DEPTH - row * BAY_SPACING - BAY_SPACING / 2
    const x = side === 'left' ? -xWall : xWall
    const inward = side === 'left' ? 1 : -1
    return {
      index,
      side,
      position: [x, 0, z],
      rotationY: side === 'left' ? Math.PI / 2 : -Math.PI / 2,
      view: {
        // Cadrage : socle, hologramme et cartel mural restent dans le champ
        position: [x + inward * VIEW_DISTANCE, 3.2, z + 2.2],
        target: [x, 2.9, z],
      },
    }
  })

  const back = -front
  return {
    width,
    length,
    height,
    bays,
    entranceView: { position: [0, 3.4, front - 1.5], target: [0, 2.2, front - 14] },
    centerpiece: [0, 0, back + APSE_DEPTH / 2 + 0.5],
    portal: [0, 0, back + 0.35],
    bounds: { minX: -width / 2 + 1.2, maxX: width / 2 - 1.2, minZ: back + 1.5, maxZ: front - 0.8 },
  }
}

/** Index suivant / précédent, en boucle. */
export function stepIndex(current: number | null, delta: 1 | -1, count: number): number {
  if (count === 0) return 0
  if (current === null) return delta === 1 ? 0 : count - 1
  return (current + delta + count) % count
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}
