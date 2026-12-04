import type { TimelineYear } from '../services/types'

export const FIRST_YEAR = 2006
export const LAST_YEAR = 2046
export const PRESENT = 2026

export function filterTimeline(years: TimelineYear[], room: string): TimelineYear[] {
  if (!room) return years
  return years.map((y) => ({ ...y, items: y.items.filter((i) => i.exhibition_slug === room) }))
}

/** Statistiques d'une période [from, to] : nombre d'innovations par salle. */
export function periodStats(years: TimelineYear[], from: number, to: number) {
  const items = years.filter((y) => y.year >= from && y.year <= to).flatMap((y) => y.items)
  const byRoom: Record<string, { name: string; color: string; count: number }> = {}
  for (const i of items) {
    byRoom[i.exhibition_slug] ??= { name: i.exhibition_name, color: i.exhibition_color, count: 0 }
    byRoom[i.exhibition_slug].count++
  }
  return { total: items.length, fictional: items.filter((i) => i.is_fictional).length, byRoom, items }
}
