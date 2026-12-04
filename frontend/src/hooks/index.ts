import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { useAppStore } from '../store/useAppStore'

/** Chargement asynchrone simple avec états loading / error et rechargement. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    fn().then((d) => { if (alive) setData(d) })
      .catch((e: Error) => { if (alive) setError(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, error, loading, reload, setData }
}

export function usePrefersReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** Détecte la prise en charge de WebGL (sinon : mode 2D simplifié). */
export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')))
  } catch {
    return false
  }
}

/** Suggère la qualité graphique selon l'appareil (mémoire, cœurs, écran tactile). */
export function suggestQuality(): 'high' | 'low' {
  const nav = navigator as Navigator & { deviceMemory?: number }
  const lowMem = (nav.deviceMemory ?? 8) <= 4
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4
  const small = window.innerWidth < 768
  return lowMem || fewCores || small ? 'low' : 'high'
}

export function useIsMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  useEffect(() => {
    const on = () => setMobile(window.innerWidth < 768)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return mobile
}

/** Enregistre une visite dans le passeport temporel (une seule fois par montage). */
export function useRecordVisit(kind: 'room' | 'innovation', slug: string | undefined) {
  const notify = useAppStore((s) => s.notify)
  const done = useRef<string | null>(null)
  useEffect(() => {
    if (!slug || done.current === slug) return
    done.current = slug
    api.visit(kind, slug)
      .then((r) => r.new_badges.forEach((b) => notify(`🏅 Nouveau badge : ${b.name} !`, 'badge')))
      .catch(() => { /* la visite reste possible même si l'enregistrement échoue */ })
  }, [kind, slug, notify])
}

export function useDocumentTitle(title: string) {
  useEffect(() => { document.title = `${title} · HUMANITY 2046` }, [title])
}
