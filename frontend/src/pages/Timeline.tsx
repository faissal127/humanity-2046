import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Scale } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle } from '../hooks'
import { Empty, ErrorBox, Loader, PageHeader } from '../components/ui'
import { InnovationCard } from '../components/InnovationCard'
import { InnovationModal } from '../components/InnovationModal'
import type { Innovation } from '../services/types'
import { FIRST_YEAR, LAST_YEAR, PRESENT, filterTimeline, periodStats } from './timelineUtils'

const PRESETS: [string, number, number][] = [
  ['2006-2015', 2006, 2015], ['2016-2026', 2016, 2026], ['2027-2036', 2027, 2036], ['2037-2046', 2037, 2046],
]

export default function Timeline() {
  useDocumentTitle('Frise chronologique')
  const { data, error, loading, reload } = useAsync(() => api.timeline(), [])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const [room, setRoom] = useState('')
  const [year, setYear] = useState(2015)
  const [open, setOpen] = useState<Innovation | null>(null)
  const [compare, setCompare] = useState<[number, number]>([0, 2])
  const stripRef = useRef<HTMLDivElement>(null)

  const years = useMemo(() => (data ? filterTimeline(data, room) : []), [data, room])
  const current = years.find((y) => y.year === year)

  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-year="${year}"]`)
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [year])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') setYear((y) => Math.min(LAST_YEAR, y + 1))
    if (e.key === 'ArrowLeft') setYear((y) => Math.max(FIRST_YEAR, y - 1))
  }

  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  const max = Math.max(1, ...years.map((y) => y.items.length))
  const A = periodStats(years, PRESETS[compare[0]][1], PRESETS[compare[0]][2])
  const B = periodStats(years, PRESETS[compare[1]][1], PRESETS[compare[1]][2])

  return (
    <div className="pb-16">
      <PageHeader kicker="2006 → 2046" title="Frise chronologique interactive">
        Naviguez année par année. La ligne verticale marque 2026 : avant, les réalisations sont documentées ; après, ce sont les projections du musée.
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <label htmlFor="tl-room" className="text-sm text-muted">Domaine :</label>
          <select id="tl-room" className="input w-auto" value={room} onChange={(e) => setRoom(e.target.value)}>
            <option value="">Tous les domaines</option>
            {rooms?.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
          </select>
          <div className="ml-auto flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-emerald-400" />2006-2026 : historique documenté</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-violet-400" />2027-2046 : fiction du musée</span>
          </div>
        </div>

        {/* Bande des années */}
        <div className="panel relative p-3">
          <div ref={stripRef} role="listbox" aria-label="Sélection de l'année" tabIndex={0} onKeyDown={onKey}
            aria-activedescendant={`y-${year}`} className="flex items-end gap-1 overflow-x-auto pb-2 scrollbar-thin">
            {years.map((y) => {
              const fiction = y.year > PRESENT
              const h = 12 + (y.items.length / max) * 70
              return (
                <button key={y.year} id={`y-${y.year}`} data-year={y.year} role="option" aria-selected={year === y.year}
                  onClick={() => setYear(y.year)} tabIndex={-1}
                  className={`group relative flex w-11 shrink-0 flex-col items-center gap-1 rounded-lg py-1 transition ${year === y.year ? 'bg-white/10' : 'hover:bg-white/5'} ${y.year === PRESENT ? 'border-r-2 border-dashed border-amber-300' : ''}`}>
                  <span className={`w-5 rounded-t ${fiction ? 'bg-violet-400/80' : 'bg-emerald-400/80'} ${year === y.year ? 'ring-2 ring-white' : ''}`} style={{ height: h }} aria-hidden />
                  <span className={`text-[11px] font-mono ${year === y.year ? 'font-bold text-white light:text-black' : 'text-muted'}`}>{String(y.year).slice(2)}</span>
                  <span className="sr-only">{y.year} : {y.items.length} innovation(s)</span>
                </button>
              )
            })}
          </div>
          <input type="range" min={FIRST_YEAR} max={LAST_YEAR} value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="mt-2 w-full accent-cyan-400" aria-label="Curseur de l'année" />
        </div>

        {/* Année sélectionnée */}
        <div className="mt-6 flex items-center gap-3">
          <button className="btn btn-ghost px-3" onClick={() => setYear(Math.max(FIRST_YEAR, year - 1))} aria-label="Année précédente"><ChevronLeft className="h-5 w-5" /></button>
          <AnimatePresence mode="wait">
            <motion.h2 key={year} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className="font-display text-4xl font-black"><span className={year > PRESENT ? 'text-violet-300' : 'text-gradient'}>{year}</span></motion.h2>
          </AnimatePresence>
          <button className="btn btn-ghost px-3" onClick={() => setYear(Math.min(LAST_YEAR, year + 1))} aria-label="Année suivante"><ChevronRight className="h-5 w-5" /></button>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${year > PRESENT ? 'bg-violet-500/20 text-violet-200 light:text-violet-800' : 'bg-emerald-500/20 text-emerald-200 light:text-emerald-800'}`}>
            {year > PRESENT ? 'Projection fictive' : 'Réalisations documentées'}
          </span>
        </div>
        <div className="mt-4">
          {current && current.items.length > 0 ? (
            <motion.div key={`${year}-${room}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {current.items.map((i) => <InnovationCard key={i.slug} innovation={i} onOpen={setOpen} />)}
            </motion.div>
          ) : <Empty>Aucune exposition pour {year}{room ? ' dans ce domaine' : ''}. Essayez une année voisine.</Empty>}
        </div>

        {/* Comparaison des périodes */}
        <section className="panel mt-12 p-5" aria-labelledby="cmp-title">
          <h2 id="cmp-title" className="flex items-center gap-2 font-display text-xl font-bold"><Scale className="h-5 w-5 text-cyan-300" />Comparer deux périodes</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {[0, 1].map((side) => {
              const S = side === 0 ? A : B
              return (
                <div key={side}>
                  <label className="label" htmlFor={`cmp-${side}`}>Période {side === 0 ? 'A' : 'B'}</label>
                  <select id={`cmp-${side}`} className="input" value={compare[side]}
                    onChange={(e) => setCompare(side === 0 ? [Number(e.target.value), compare[1]] : [compare[0], Number(e.target.value)])}>
                    {PRESETS.map(([l], i) => <option key={l} value={i}>{l}{i >= 2 ? ' (fiction)' : ''}</option>)}
                  </select>
                  <p className="mt-3 text-sm"><strong className="text-2xl">{S.total}</strong> innovations{S.fictional ? ` dont ${S.fictional} fictives` : ''}</p>
                  <ul className="mt-2 space-y-1.5">
                    {Object.entries(S.byRoom).map(([slug, r]) => (
                      <li key={slug} className="text-xs">
                        <div className="flex justify-between"><span>{r.name}</span><span>{r.count}</span></div>
                        <div className="h-2 rounded bg-white/10"><div className="h-2 rounded" style={{ width: `${(r.count / Math.max(1, S.total)) * 100}%`, background: r.color }} /></div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>
      </div>
      <InnovationModal innovation={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
