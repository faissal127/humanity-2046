import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Atom, Bot, Building2, CalendarRange, Rocket, SkipForward, Trophy } from 'lucide-react'
import { ROOM_ICONS } from '../components/roomIcons'
import { api } from '../services/api'
import { detectWebGL, suggestQuality, useAsync, useDocumentTitle, usePrefersReducedMotion } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { InnovationCard } from '../components/InnovationCard'
import { InnovationModal } from '../components/InnovationModal'
import type { Innovation } from '../services/types'

const EarthIntro = lazy(() => import('../museum3d/EarthIntro').then((m) => ({ default: m.EarthIntro })))


const INTRO_LINES = [
  '2026. Une intelligence artificielle mystérieuse ouvre une brèche dans le temps.',
  'Un visiteur voyage jusqu\'en 2046 et découvre ce que l\'humanité a accompli…',
  '… puis revient pour bâtir un musée et partager ces réussites.',
]

function Counter({ value, label }: { value: number; label: string }) {
  const reduced = usePrefersReducedMotion()
  const [n, setN] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) { setN(value); return }
    let frame = 0
    const start = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 1200)
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))))
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduced])
  return (
    <div className="panel px-5 py-4 text-center">
      <p className="font-display text-3xl font-bold text-gradient">{n}</p>
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
    </div>
  )
}

export default function Home() {
  useDocumentTitle('Accueil')
  const { introSeen, setIntroSeen, quality, setQuality } = useAppStore()
  const reduced = usePrefersReducedMotion()
  const webgl = useMemo(() => detectWebGL(), [])
  const [line, setLine] = useState(introSeen || reduced ? INTRO_LINES.length : 0)
  const navigate = useNavigate()
  const { data: stats } = useAsync(() => api.stats(), [])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const { data: featured } = useAsync(() => api.innovations({ featured: 'true', limit: 8 }), [])
  const [open, setOpen] = useState<Innovation | null>(null)

  useEffect(() => { if (!localStorage.getItem('h2046-preferences')) setQuality(suggestQuality()) }, [setQuality])
  useEffect(() => {
    if (line >= INTRO_LINES.length) { setIntroSeen(true); return }
    const t = setTimeout(() => setLine((l) => l + 1), 2600)
    return () => clearTimeout(t)
  }, [line, setIntroSeen])
  const introDone = line >= INTRO_LINES.length

  return (
    <div>
      {/* Héros cinématique */}
      <section className="relative flex min-h-[calc(100dvh-4rem)] items-center overflow-hidden">
        <div className="absolute inset-0 opacity-90 light:opacity-30">
          {webgl ? <Suspense fallback={null}><EarthIntro animate={!reduced} quality={quality} /></Suspense>
            : <div className="h-full w-full bg-[radial-gradient(circle_at_50%_50%,#0b3b6f,transparent_45%)]" />}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[var(--bg)]/30 to-[var(--bg)]" />
        <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
          <AnimatePresence mode="wait">
            {!introDone ? (
              <motion.div key={line} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
                className="mx-auto max-w-2xl text-center" aria-live="polite">
                <p className="font-display text-xl leading-relaxed text-white sm:text-2xl">{INTRO_LINES[line]}</p>
              </motion.div>
            ) : (
              <motion.div key="hero" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="max-w-3xl">
                <p className="mb-3 font-display text-xs uppercase tracking-[0.4em] text-cyan-300 light:text-cyan-700">Musée numérique · 2006 — 2046</p>
                <h1 className="font-display text-5xl font-black leading-none sm:text-7xl"><span className="text-gradient">HUMANITY</span> 2046</h1>
                <p className="mt-4 text-xl font-semibold sm:text-2xl">Bienvenue dans le musée des réussites de l'humanité.</p>
                <p className="mt-4 max-w-2xl text-muted sm:text-lg">
                  Entre 2006 et 2046, l'humanité a transformé son destin grâce à l'imagination, à la science, à la technologie et à la solidarité.
                  Découvrez les inventions et les découvertes qui ont façonné notre monde.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <button className="btn btn-primary px-6 py-3.5 text-base" onClick={() => navigate('/musee')}><Building2 className="h-5 w-5" /> ENTRER DANS LE MUSÉE</button>
                  <Link className="btn btn-ghost px-6 py-3.5 text-base" to="/histoire">DÉCOUVRIR NOTRE HISTOIRE</Link>
                </div>
                <p className="mt-6 text-sm italic text-muted">« Le futur appartient à ceux qui osent imaginer. »</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!introDone && (
          <button className="btn btn-ghost absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/40 text-white" onClick={() => setLine(INTRO_LINES.length)}>
            <SkipForward className="h-4 w-4" /> Passer l'introduction
          </button>
        )}
      </section>

      {/* Compteurs */}
      <section className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 sm:grid-cols-4 sm:px-6" aria-label="Le musée en chiffres">
        <Counter value={stats?.innovations ?? 0} label="Innovations exposées" />
        <Counter value={stats?.historical ?? 0} label="Réalisations historiques" />
        <Counter value={stats?.fictional ?? 0} label="Projections 2027-2046" />
        <Counter value={stats?.rooms ?? 0} label="Salles thématiques" />
      </section>

      {/* Catégories / salles */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">Six bâtiments, six grandes aventures</h2>
        <p className="mt-2 text-muted">Chaque salle a sa propre architecture dans la ville-musée 3D.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms?.map((r) => {
            const Icon = ROOM_ICONS[r.icon] ?? Atom
            return (
              <Link key={r.slug} to={`/salles/${r.slug}`} className="panel group p-5 transition hover:-translate-y-1" style={{ borderColor: `${r.color}55` }}>
                <Icon className="h-8 w-8" style={{ color: r.color }} aria-hidden />
                <h3 className="mt-3 font-semibold">{r.name}</h3>
                <p className="mt-1 text-sm text-muted">{r.tagline}</p>
                <p className="mt-3 text-xs font-semibold" style={{ color: r.color }}>{r.innovation_count} expositions →</p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Innovations phares */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Innovations phares</h2>
          <Link to="/innovations" className="text-sm text-cyan-300 hover:underline light:text-cyan-700">Tout le catalogue →</Link>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured?.items.map((i) => <InnovationCard key={i.slug} innovation={i} onOpen={setOpen} />)}
        </div>
      </section>

      {/* Fonctionnalités */}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {[
          { to: '/frise', icon: CalendarRange, t: 'Frise 2006 → 2046', d: 'Voyagez année par année et comparez les époques.' },
          { to: '/aura', icon: Bot, t: 'Guide AURA', d: 'Posez vos questions au guide du musée.' },
          { to: '/quiz', icon: Trophy, t: 'Quiz & badges', d: 'Testez-vous et remplissez votre passeport temporel.' },
          { to: '/inventer-2050', icon: Rocket, t: 'Et si nous inventions 2050 ?', d: 'Proposez votre propre invention pour le futur.' },
        ].map(({ to, icon: Icon, t, d }) => (
          <Link key={to} to={to} className="panel p-5 transition hover:-translate-y-1">
            <Icon className="h-7 w-7 text-cyan-300" aria-hidden />
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </Link>
        ))}
      </section>
      <InnovationModal innovation={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
