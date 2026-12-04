import { beforeEach, describe, expect, it } from 'vitest'
import { BAY_SPACING, computeGalleryLayout, stepIndex } from '../exhibitions/galleryLayout'
import { useGalleryStore } from '../exhibitions/galleryStore'
import { isBright, themeFor } from '../exhibitions/roomThemes'

describe('computeGalleryLayout', () => {
  const layout = computeGalleryLayout(8)

  it('alterne les baies gauche / droite et les oriente vers l’allée', () => {
    expect(layout.bays).toHaveLength(8)
    layout.bays.forEach((b, i) => {
      expect(b.side).toBe(i % 2 === 0 ? 'left' : 'right')
      expect(Math.sign(b.position[0])).toBe(b.side === 'left' ? -1 : 1)
      expect(b.rotationY).toBeCloseTo(b.side === 'left' ? Math.PI / 2 : -Math.PI / 2)
    })
  })

  it('espace régulièrement les travées de l’entrée vers l’abside', () => {
    expect(layout.bays[0].position[2]).toBe(layout.bays[1].position[2])
    expect(layout.bays[0].position[2] - layout.bays[2].position[2]).toBe(BAY_SPACING)
    expect(layout.bays[7].position[2]).toBeGreaterThan(layout.centerpiece[2])
    expect(layout.centerpiece[2]).toBeGreaterThan(layout.portal[2])
  })

  it('place les baies et les points de vue à l’intérieur des murs', () => {
    for (const b of layout.bays) {
      expect(Math.abs(b.position[0])).toBeLessThan(layout.width / 2)
      expect(Math.abs(b.position[2])).toBeLessThan(layout.length / 2)
      const [vx, , vz] = b.view.position
      expect(vx).toBeGreaterThanOrEqual(layout.bounds.minX)
      expect(vx).toBeLessThanOrEqual(layout.bounds.maxX)
      expect(vz).toBeGreaterThanOrEqual(layout.bounds.minZ)
      expect(vz).toBeLessThanOrEqual(layout.bounds.maxZ)
      // la caméra regarde bien vers le mur de l'exposition
      expect(Math.sign(b.view.target[0] - vx)).toBe(Math.sign(b.position[0]))
    }
  })

  it('allonge la salle avec le nombre d’expositions et gère une salle vide', () => {
    expect(computeGalleryLayout(12).length).toBeGreaterThan(layout.length)
    const empty = computeGalleryLayout(0)
    expect(empty.bays).toHaveLength(0)
    expect(empty.length).toBeGreaterThan(0)
  })
})

describe('stepIndex', () => {
  it('boucle dans les deux sens', () => {
    expect(stepIndex(null, 1, 5)).toBe(0)
    expect(stepIndex(null, -1, 5)).toBe(4)
    expect(stepIndex(4, 1, 5)).toBe(0)
    expect(stepIndex(0, -1, 5)).toBe(4)
    expect(stepIndex(2, 1, 0)).toBe(0)
  })
})

describe('galleryStore', () => {
  beforeEach(() => { useGalleryStore.getState().reset(); useGalleryStore.getState().setCount(3) })

  it('démarre la visite guidée sur la première exposition', () => {
    useGalleryStore.getState().setTouring(true)
    expect(useGalleryStore.getState().focus).toBe(0)
    expect(useGalleryStore.getState().touring).toBe(true)
  })

  it('revient à l’entrée et arrête la visite avec overview()', () => {
    const s = useGalleryStore.getState()
    s.setTouring(true); s.next(); s.next()
    expect(useGalleryStore.getState().focus).toBe(2)
    const tick = useGalleryStore.getState().resetTick
    useGalleryStore.getState().overview()
    const after = useGalleryStore.getState()
    expect(after.focus).toBeNull()
    expect(after.touring).toBe(false)
    expect(after.resetTick).toBe(tick + 1)
  })
})

describe('roomThemes', () => {
  it('donne six ambiances distinctes', () => {
    const keys = ['tower', 'dome', 'eco', 'hangar', 'observatory', 'agora'].map((a) => themeFor(a))
    expect(new Set(keys.map((t) => t.key)).size).toBe(6)
    expect(new Set(keys.map((t) => t.ceiling)).size).toBe(6)
    expect(keys.filter(isBright).map((t) => t.key).sort()).toEqual(['dome', 'eco'])
  })
})
