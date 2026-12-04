import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, Maximize2, Pause, Play, ScanEye,
} from 'lucide-react'
import type { Exhibition, Innovation } from '../services/types'
import { FictionBadge } from '../components/ui'
import { Illustration } from '../components/Illustration'
import { useRecordVisit } from '../hooks'
import { computeGalleryLayout } from './galleryLayout'
import { useGalleryStore, type WalkDir } from './galleryStore'
import type { RoomTheme } from './roomThemes'

export const TOUR_STEP_MS = 9000

const glass = 'border border-white/15 bg-[rgba(4,8,20,0.78)] text-slate-100 shadow-2xl backdrop-blur-xl'

/** Raccourcis clavier de la salle (désactivés quand une fiche est ouverte ou qu'on saisit du texte). */
export function useGalleryKeyboard(enabled: boolean, onOpenFocused: () => void) {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      const s = useGalleryStore.getState()
      if (e.key === 'ArrowRight') { e.preventDefault(); s.setTouring(false); s.next() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); s.setTouring(false); s.prev() }
      else if (e.key === 'Escape') s.overview()
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); s.setTouring(!s.touring) }
      else if (e.key === 'Enter' && s.focus !== null && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) onOpenFocused()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, onOpenFocused])
}

/** Avance automatiquement la visite guidée. */
export function useGuidedTour() {
  const touring = useGalleryStore((s) => s.touring)
  const focus = useGalleryStore((s) => s.focus)
  useEffect(() => {
    if (!touring) return
    const t = setTimeout(() => useGalleryStore.getState().next(), TOUR_STEP_MS)
    return () => clearTimeout(t)
  }, [touring, focus])
}

function FocusCard({ inv, index, total, onOpen }: { inv: Innovation; index: number; total: number; onOpen: (i: Innovation) => void }) {
  useRecordVisit('innovation', inv.slug)
  const { touring, setTouring, next, prev } = useGalleryStore()
  return (
    <motion.aside key={inv.slug} aria-live="polite" aria-labelledby="focus-title"
      initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.35 }}
      className={`${glass} pointer-events-auto absolute inset-x-3 bottom-[4.75rem] max-h-[44vh] overflow-y-auto rounded-2xl md:inset-x-auto md:bottom-auto md:right-4 md:top-20 md:max-h-[calc(100%-7rem)] md:w-[380px] scrollbar-thin`}>
      <div className="relative h-36 overflow-hidden rounded-t-2xl md:h-44">
        <Illustration innovation={inv} />
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] text-white">Exposition {index + 1} / {total}</span>
        {touring && (
          <span key={inv.slug} className="absolute inset-x-0 bottom-0 h-1 origin-left bg-cyan-300" style={{ animation: `tour ${TOUR_STEP_MS}ms linear forwards` }} />
        )}
      </div>
      <div className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-2xl font-bold" style={{ color: inv.exhibition_color }}>{inv.year}</span>
          <FictionBadge fictional={inv.is_fictional} />
        </div>
        <h2 id="focus-title" className="font-display text-xl font-bold leading-tight">{inv.name}</h2>
        <p className="text-sm text-slate-300">{inv.summary}</p>
        {inv.impact && (
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">Impact</p>
            <p className="mt-1 line-clamp-3 text-sm text-slate-200">{inv.impact}</p>
          </div>
        )}
        <button className="btn btn-primary w-full" onClick={() => onOpen(inv)}><Maximize2 className="h-4 w-4" /> Fiche complète</button>
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost flex-1 border-white/20 py-2 text-sm text-white" onClick={() => { setTouring(false); prev() }} aria-label="Exposition précédente"><ChevronLeft className="h-4 w-4" />Préc.</button>
          <button className={`btn flex-1 py-2 text-sm ${touring ? 'bg-cyan-400 text-slate-950' : 'btn-ghost border-white/20 text-white'}`} onClick={() => setTouring(!touring)} aria-pressed={touring}>
            {touring ? <><Pause className="h-4 w-4" />Pause</> : <><Play className="h-4 w-4" />Visite</>}
          </button>
          <button className="btn btn-ghost flex-1 border-white/20 py-2 text-sm text-white" onClick={() => { setTouring(false); next() }} aria-label="Exposition suivante">Suiv.<ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
    </motion.aside>
  )
}

function IntroCard({ exhibition, theme, total }: { exhibition: Exhibition; theme: RoomTheme; total: number }) {
  const { setTouring, setFocus } = useGalleryStore()
  return (
    <motion.aside initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
      className={`${glass} pointer-events-auto absolute inset-x-3 bottom-[4.75rem] rounded-2xl p-5 md:inset-x-auto md:bottom-auto md:right-4 md:top-20 md:w-[380px]`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: exhibition.color }}>{theme.label} · {total} expositions</p>
      <h2 className="mt-2 font-display text-xl font-bold">{exhibition.tagline}</h2>
      <p className="mt-2 text-sm text-slate-300">{exhibition.description}</p>
      <p className="mt-3 text-xs italic text-slate-400">{theme.ambience}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button className="btn btn-primary" onClick={() => setTouring(true)} autoFocus><Play className="h-4 w-4" /> Visite guidée</button>
        <button className="btn btn-ghost border-white/20 text-white" onClick={() => setFocus(0)}><ScanEye className="h-4 w-4" /> Explorer</button>
      </div>
      <p className="mt-4 hidden text-[11px] leading-relaxed text-slate-400 md:block">
        Cliquez sur une exposition · ← → pour passer de l'une à l'autre · Z Q S D pour marcher · glisser pour regarder · Échap : retour à l'entrée · Espace : visite guidée
      </p>
    </motion.aside>
  )
}

/** Plan de salle interactif (vue de dessus) : la mini-carte de la galerie. */
export function FloorPlan({ innovations, color }: { innovations: Innovation[]; color: string }) {
  const layout = useMemo(() => computeGalleryLayout(innovations.length), [innovations.length])
  const focus = useGalleryStore((s) => s.focus)
  const { setFocus, setTouring } = useGalleryStore()
  const W = layout.width, L = layout.length
  const sx = (x: number) => ((x + W / 2) / W) * 60 + 5
  const sz = (z: number) => ((L / 2 - z) / L) * 150 + 5
  return (
    <svg viewBox="0 0 70 160" className="h-40 w-[70px]" role="group" aria-label="Plan de la salle">
      <rect x="5" y="5" width="60" height="150" rx="3" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.35)" />
      <rect x="27" y="152" width="16" height="3" fill="#94a3b8"><title>Entrée</title></rect>
      <circle cx={sx(layout.centerpiece[0])} cy={sz(layout.centerpiece[2])} r="6" fill="none" stroke={color} strokeDasharray="2 2"><title>Œuvre centrale</title></circle>
      <path d="M27 5 a8 8 0 0 1 16 0" fill={color} opacity=".7"><title>Portail</title></path>
      {layout.bays.map((b) => {
        const inv = innovations[b.index]
        const active = focus === b.index
        return (
          <g key={b.index} role="button" tabIndex={0} aria-label={`Aller à : ${inv.name}`} aria-pressed={active} className="cursor-pointer focus:outline-none"
            onClick={() => { setTouring(false); setFocus(b.index) }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTouring(false); setFocus(b.index) } }}>
            <circle cx={sx(b.position[0])} cy={sz(b.position[2])} r={active ? 5 : 3.6} fill={inv.is_fictional ? '#a78bfa' : color} stroke={active ? '#fff' : 'none'} strokeWidth="1.5">
              <title>{`${inv.year} · ${inv.name}`}</title>
            </circle>
          </g>
        )
      })}
    </svg>
  )
}

function WalkPad() {
  const setWalk = useGalleryStore((s) => s.setWalk)
  const btn = (d: Exclude<WalkDir, null>, icon: React.ReactNode, label: string) => (
    <button aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black/55 text-white backdrop-blur active:bg-cyan-500/40"
      onPointerDown={() => setWalk(d)} onPointerUp={() => setWalk(null)} onPointerLeave={() => setWalk(null)} onPointerCancel={() => setWalk(null)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setWalk(d) }} onKeyUp={() => setWalk(null)} onBlur={() => setWalk(null)}>
      {icon}
    </button>
  )
  return (
    <div className="pointer-events-auto grid grid-cols-3 gap-1" role="group" aria-label="Se déplacer dans la salle">
      <span />{btn('forward', <ArrowUp className="h-4 w-4" />, 'Avancer')}<span />
      {btn('left', <ArrowLeft className="h-4 w-4" />, 'Aller à gauche')}{btn('back', <ArrowDown className="h-4 w-4" />, 'Reculer')}{btn('right', <ArrowRight className="h-4 w-4" />, 'Aller à droite')}
    </div>
  )
}

export function RoomHud({ exhibition, theme, innovations, onOpen }: {
  exhibition: Exhibition; theme: RoomTheme; innovations: Innovation[]; onOpen: (i: Innovation) => void
}) {
  const focus = useGalleryStore((s) => s.focus)
  const current = focus !== null ? innovations[focus] : null
  return (
    <div className="pointer-events-none absolute inset-0">
      <style>{'@keyframes tour{from{transform:scaleX(0)}to{transform:scaleX(1)}}'}</style>
      <AnimatePresence mode="wait">
        {current
          ? <FocusCard key={current.slug} inv={current} index={focus!} total={innovations.length} onOpen={onOpen} />
          : <IntroCard key="intro" exhibition={exhibition} theme={theme} total={innovations.length} />}
      </AnimatePresence>
      <div className={`${glass} pointer-events-auto absolute left-4 top-20 hidden rounded-2xl p-2 md:block`}>
        <FloorPlan innovations={innovations} color={exhibition.color} />
      </div>
      <div className="absolute bottom-4 left-4 hidden md:block"><WalkPad /></div>
    </div>
  )
}
