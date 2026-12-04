import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react'
import type { Innovation } from '../services/types'
import { Illustration } from '../components/Illustration'
import { FictionBadge } from '../components/ui'

type Filter = 'all' | 'real' | 'fiction'

/**
 * « Vitrine » : présentation éditoriale plein écran, une exposition à la fois.
 * Remplace l'ancienne grille de cartes. Fonctionne sans WebGL et au lecteur d'écran
 * (carrousel ARIA, navigation clavier ← →, défilement tactile magnétique).
 */
export function ExhibitionReel({ innovations, color, onOpen }: { innovations: Innovation[]; color: string; onOpen: (i: Innovation) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const items = innovations.filter((i) => filter === 'all' || (filter === 'fiction') === i.is_fictional)
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  const goTo = useCallback((i: number) => {
    const el = track.current
    if (!el || items.length === 0) return
    const idx = Math.max(0, Math.min(items.length - 1, i))
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' })
    setActive(idx)
  }, [items.length])

  useEffect(() => { track.current?.scrollTo({ left: 0 }); setActive(0) }, [filter])

  const onScroll = () => {
    const el = track.current
    if (el && el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth))
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1) }
  }

  const current = items[active]

  return (
    <section className="relative flex h-full flex-col overflow-hidden text-slate-100" aria-roledescription="carrousel" aria-label="Vitrine des expositions"
      style={{ background: `radial-gradient(1200px 600px at 20% 30%, ${color}22, transparent 60%), radial-gradient(900px 500px at 90% 80%, #7c3aed22, transparent 60%), #040817` }}>
      {/* Barre supérieure : filtres + compteur */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2 pt-20 sm:px-8">
        <div role="group" aria-label="Filtrer les expositions" className="flex gap-1 rounded-full border border-white/15 bg-white/5 p-1">
          {([['all', 'Toutes'], ['real', '2006-2026 · Historiques'], ['fiction', '2027-2046 · Fictions']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${filter === k ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'}`}>{l}</button>
          ))}
        </div>
        <p className="ml-auto font-mono text-sm text-slate-400" aria-live="polite">
          <span className="text-2xl font-bold text-white">{String(items.length ? active + 1 : 0).padStart(2, '0')}</span> / {String(items.length).padStart(2, '0')}
        </p>
      </div>

      {/* Piste des diapositives */}
      <div ref={track} onScroll={onScroll} onKeyDown={onKeyDown} tabIndex={0}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth focus:outline-none [scrollbar-width:none]">
        {items.map((inv, i) => (
          <article key={inv.slug} role="group" aria-roledescription="diapositive" aria-label={`${i + 1} sur ${items.length} : ${inv.name}`}
            className="grid h-full w-full shrink-0 snap-center grid-rows-[auto_1fr] gap-6 overflow-y-auto px-4 pb-6 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1 lg:items-center lg:gap-12 scrollbar-thin">
            <div className="relative mx-auto mt-8 aspect-[5/4] w-full max-w-xl lg:mt-0 lg:max-w-none">
              <div className="absolute -inset-6 rounded-[2rem] opacity-60 blur-3xl" style={{ background: inv.is_fictional ? '#7c3aed55' : `${inv.exhibition_color}55` }} />
              <div className="relative h-full overflow-hidden rounded-[1.5rem] border border-white/15 shadow-2xl">
                <Illustration innovation={inv} />
              </div>
              <span aria-hidden className="pointer-events-none absolute -right-2 -top-10 select-none font-display text-[5.5rem] font-black leading-none text-transparent sm:text-[8rem]"
                style={{ WebkitTextStroke: `2px ${inv.is_fictional ? '#a78bfa' : inv.exhibition_color}` }}>{inv.year}</span>
            </div>
            <div className="mx-auto w-full max-w-xl space-y-4 lg:mx-0">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <FictionBadge fictional={inv.is_fictional} />
                {inv.category_name && <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-slate-300">{inv.category_name}</span>}
              </div>
              <h3 className="font-display text-3xl font-bold leading-tight sm:text-4xl">{inv.name}</h3>
              <p className="text-lg text-slate-300">{inv.summary}</p>
              <dl className="grid gap-3 sm:grid-cols-2">
                {[['Fonctionnement', inv.how_it_works], ['Problème résolu', inv.problem_solved], ['Impact', inv.impact],
                  [inv.is_fictional ? 'Porteur (imaginaire)' : 'Inventeur / organisation', inv.inventor]]
                  .filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                      <dt className="text-[11px] font-bold uppercase tracking-wider" style={{ color: inv.is_fictional ? '#c4b5fd' : inv.exhibition_color }}>{k}</dt>
                      <dd className="mt-1 line-clamp-4 text-sm text-slate-200">{v}</dd>
                    </div>
                  ))}
              </dl>
              <button className="btn btn-primary" onClick={() => onOpen(inv)}><Maximize2 className="h-4 w-4" /> Fiche complète et sources</button>
            </div>
          </article>
        ))}
        {items.length === 0 && <p className="m-auto text-slate-400">Aucune exposition pour ce filtre.</p>}
      </div>

      {/* Frise de navigation */}
      <div className="flex items-center gap-3 border-t border-white/10 bg-black/30 py-3 pl-4 pr-28 backdrop-blur sm:pl-8">
        <button className="btn btn-ghost border-white/20 p-2 text-white" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Exposition précédente"><ChevronLeft className="h-5 w-5" /></button>
        <ol className="relative flex flex-1 items-center justify-between gap-1 overflow-x-auto py-2 [scrollbar-width:none]" aria-label="Frise des expositions">
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
          {items.map((inv, i) => (
            <li key={inv.slug} className="relative">
              <button onClick={() => goTo(i)} aria-current={i === active} aria-label={`${inv.year} · ${inv.name}`}
                className={`flex flex-col items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] transition ${i === active ? 'text-white' : 'text-slate-500 hover:text-slate-200'}`}>
                <span className={`block rounded-full transition-all ${i === active ? 'h-3 w-3' : 'h-2 w-2'}`} style={{ background: inv.is_fictional ? '#a78bfa' : inv.exhibition_color }} />
                {inv.year}
              </button>
            </li>
          ))}
        </ol>
        <button className="btn btn-ghost border-white/20 p-2 text-white" onClick={() => goTo(active + 1)} disabled={active >= items.length - 1} aria-label="Exposition suivante"><ChevronRight className="h-5 w-5" /></button>
      </div>
      <p className="sr-only" aria-live="polite">{current ? `${current.year}, ${current.name}` : ''}</p>
    </section>
  )
}
