import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Atom, Box, Building2, ChevronLeft, ChevronRight, Film, Gauge } from 'lucide-react'
import { api } from '../services/api'
import { detectWebGL, useAsync, useDocumentTitle, usePrefersReducedMotion, useRecordVisit } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, Loader, PageHeader } from '../components/ui'
import { InnovationModal } from '../components/InnovationModal'
import { ROOM_ICONS } from '../components/roomIcons'
import { ExhibitionReel } from '../exhibitions/ExhibitionReel'
import { RoomHud, useGalleryKeyboard, useGuidedTour } from '../exhibitions/RoomHud'
import { useGalleryStore } from '../exhibitions/galleryStore'
import { themeFor } from '../exhibitions/roomThemes'
import type { ExhibitionDetail, Innovation } from '../services/types'

// Three.js n'est chargé qu'à l'entrée dans une salle en 3D
const GalleryScene = lazy(() => import('../exhibitions/GalleryScene'))

export function RoomsList() {
  useDocumentTitle('Salles')
  const { data, error, loading, reload } = useAsync(() => api.exhibitions(), [])
  return (
    <div className="pb-16">
      <PageHeader kicker="Le musée" title="Les six salles thématiques">Choisissez une salle, ou parcourez la ville en 3D.</PageHeader>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {loading && <Loader />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((r) => {
            const Icon = ROOM_ICONS[r.icon] ?? Atom
            return (
              <Link key={r.slug} to={`/salles/${r.slug}`} className="panel p-6 transition hover:-translate-y-1" style={{ borderColor: `${r.color}66` }}>
                <div className="flex items-center gap-3"><Icon className="h-9 w-9" style={{ color: r.color }} aria-hidden /><span className="font-mono text-xs text-muted">SALLE {r.order}</span></div>
                <h2 className="mt-3 text-lg font-bold">{r.name}</h2>
                <p className="mt-1 text-sm italic text-muted">{r.tagline}</p>
                <p className="mt-3 line-clamp-3 text-sm text-muted">{r.description}</p>
                <p className="mt-4 text-sm font-semibold" style={{ color: r.color }}>{r.innovation_count} expositions →</p>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function RoomPage() {
  const { slug } = useParams()
  const { data, error, loading, reload } = useAsync(() => api.exhibition(slug!), [slug])
  const { data: all } = useAsync(() => api.exhibitions(), [])
  useDocumentTitle(data?.name ?? 'Salle')
  useRecordVisit('room', data?.slug)

  if (loading && !data) return <Loader label="Ouverture de la salle…" />
  if (error || !data) return <ErrorBox message={error ?? 'Salle introuvable'} onRetry={reload} />
  return <RoomExperience key={data.slug} room={data} all={all ?? []} />
}

/** Expérience immersive d'une salle : galerie 3D ou Vitrine éditoriale. */
function RoomExperience({ room, all }: { room: ExhibitionDetail; all: { slug: string; name: string; color: string; order: number }[] }) {
  const navigate = useNavigate()
  const { quality, setQuality } = useAppStore()
  const reduced = usePrefersReducedMotion()
  const webgl = useMemo(() => detectWebGL(), [])
  const [view, setView] = useState<'3d' | 'reel'>(webgl ? '3d' : 'reel')
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState<Innovation | null>(null)
  const theme = themeFor(room.architecture)
  const items = room.innovations
  const { setCount, reset } = useGalleryStore()

  useEffect(() => { setCount(items.length); return () => reset() }, [items.length, setCount, reset])
  useGuidedTour()
  const openFocused = useCallback(() => {
    const f = useGalleryStore.getState().focus
    if (f !== null) setOpen(items[f])
  }, [items])
  useGalleryKeyboard(view === '3d' && !open, openFocused)
  // La visite guidée se met en pause pendant la lecture d'une fiche
  useEffect(() => { if (open) useGalleryStore.getState().setTouring(false) }, [open])

  const idx = all.findIndex((r) => r.slug === room.slug)
  const prev = idx > 0 ? all[idx - 1] : null
  const next = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null

  const bar = 'border border-white/15 bg-[rgba(4,8,20,0.72)] text-white backdrop-blur-xl'
  return (
    <div className="relative h-[calc(100dvh-4rem)] w-full overflow-hidden" style={{ background: theme.background }}>
      {view === '3d' ? (
        <>
          <Suspense fallback={null}>
            <GalleryScene exhibition={room} innovations={items} nextRoom={next} quality={quality} reducedMotion={reduced}
              onOpen={setOpen} onReady={() => setReady(true)}
              onPortal={() => navigate(next ? `/salles/${next.slug}` : '/musee')} />
          </Suspense>
          {!ready && <div className="absolute inset-0 flex items-center justify-center bg-night-950"><Loader label={`Ouverture : ${theme.label}…`} /></div>}
          {ready && !reduced && <div className="pointer-events-none absolute inset-0 bg-night-950" style={{ animation: 'roomfade 1.1s ease-out forwards' }} />}
          <style>{'@keyframes roomfade{from{opacity:1}to{opacity:0}}'}</style>
          <RoomHud exhibition={room} theme={theme} innovations={items} onOpen={setOpen} />
        </>
      ) : (
        <ExhibitionReel innovations={items} color={room.color} onOpen={setOpen} />
      )}

      {/* Barre supérieure */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <Link to="/musee" className={`${bar} pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold`} aria-label="Retour à la ville 3D">
          <Building2 className="h-4 w-4" /><span className="hidden lg:inline">Ville 3D</span>
        </Link>
        <div className={`${bar} pointer-events-auto flex min-w-0 items-center gap-1 rounded-xl px-1 py-1`}>
          {prev ? <Link to={`/salles/${prev.slug}`} className="rounded-lg p-1.5 hover:bg-white/10" aria-label={`Salle précédente : ${prev.name}`}><ChevronLeft className="h-4 w-4" /></Link> : <span className="w-7" />}
          <div className="min-w-0 px-1 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: room.color }}>Salle {room.order} · {theme.label}</p>
            <h1 className="truncate font-display text-sm font-bold sm:text-base">{room.name}</h1>
          </div>
          {next ? <Link to={`/salles/${next.slug}`} className="rounded-lg p-1.5 hover:bg-white/10" aria-label={`Salle suivante : ${next.name}`}><ChevronRight className="h-4 w-4" /></Link> : <span className="w-7" />}
        </div>
        <div className="ml-auto flex gap-2">
          {webgl && (
            <div className={`${bar} pointer-events-auto flex rounded-xl p-1`} role="group" aria-label="Mode de visite">
              <button onClick={() => setView('3d')} aria-pressed={view === '3d'} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${view === '3d' ? 'bg-white text-slate-950' : ''}`}><Box className="h-4 w-4" /><span className="hidden sm:inline">Salle 3D</span></button>
              <button onClick={() => setView('reel')} aria-pressed={view === 'reel'} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${view === 'reel' ? 'bg-white text-slate-950' : ''}`}><Film className="h-4 w-4" /><span className="hidden sm:inline">Vitrine</span></button>
            </div>
          )}
          {view === '3d' && (
            <button className={`${bar} pointer-events-auto flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm`} onClick={() => setQuality(quality === 'high' ? 'low' : 'high')}
              aria-label={`Qualité graphique : ${quality === 'high' ? 'haute' : 'basse'}. Changer.`}>
              <Gauge className="h-4 w-4" /><span className="hidden xl:inline">{quality === 'high' ? 'Haute' : 'Basse'}</span>
            </button>
          )}
        </div>
      </header>

      {!webgl && <p role="note" className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-lg bg-black/70 px-3 py-1.5 text-xs text-white">WebGL indisponible : la salle est présentée en mode Vitrine.</p>}
      <InnovationModal innovation={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}
