import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, DoorOpen, Gauge, HelpCircle, Home, Map, RotateCcw, RotateCw, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { api } from '../services/api'
import { detectWebGL, useAsync, useDocumentTitle, useIsMobile, usePrefersReducedMotion } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { OVERVIEW, useMuseumStore, viewForBuilding, type MoveDir } from '../museum3d/museumStore'
import { Minimap } from '../museum3d/Minimap'
import { ErrorBox, Loader } from '../components/ui'
import type { Exhibition } from '../services/types'

// Chargement différé : Three.js n'est téléchargé que lorsque le visiteur entre dans la ville
const CityScene = lazy(() => import('../museum3d/CityScene').then((m) => ({ default: m.CityScene })))

export default function MuseumPage() {
  useDocumentTitle('Ville-musée 3D')
  const { data: exhibitions, error, loading, reload } = useAsync(() => api.exhibitions(), [])
  const { theme, quality, setQuality, tutorialSeen, setTutorialSeen } = useAppStore()
  const reduced = usePrefersReducedMotion()
  const webgl = useMemo(() => detectWebGL(), [])
  const [ready, setReady] = useState(false)
  const [entering, setEntering] = useState(false)
  const [showMap, setShowMap] = useState(true)
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { selected, select, fly, move } = useMuseumStore()
  const current = exhibitions?.find((e) => e.slug === selected) ?? null

  useEffect(() => { if (isMobile) setShowMap(false) }, [isMobile])
  useEffect(() => () => { select(null); fly(null); move(null) }, [select, fly, move])
  // Transition fluide vers le bâtiment sélectionné
  useEffect(() => { if (current) fly(viewForBuilding(current.position_x, current.position_z)) }, [current, fly])

  function enter(e: Exhibition) {
    setEntering(true)
    fly(viewForBuilding(e.position_x, e.position_z, true))
    setTimeout(() => navigate(`/salles/${e.slug}`), reduced ? 100 : 1300)
  }

  if (loading) return <Loader label="Préparation de la ville-musée…" />
  if (error || !exhibitions) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  if (!webgl) return <Fallback2D exhibitions={exhibitions} />

  return (
    <div className="relative h-[calc(100dvh-4rem)] w-full overflow-hidden bg-night-950">
      <Suspense fallback={<Loader label="Chargement du moteur 3D…" />}>
        <CityScene exhibitions={exhibitions} night={theme === 'night'} quality={quality} reducedMotion={reduced} onReady={() => setReady(true)} />
      </Suspense>

      {!ready && <div className="absolute inset-0 flex items-center justify-center bg-night-950"><Loader label="Construction de la ville…" /></div>}

      {/* Barre d'outils */}
      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
        <Link to="/" className="btn btn-ghost bg-black/50 px-3 py-2 text-sm text-white" aria-label="Retour à l'accueil"><Home className="h-4 w-4" /><span className="hidden sm:inline">Accueil</span></Link>
        <button className="btn btn-ghost bg-black/50 px-3 py-2 text-sm text-white" onClick={() => { select(null); fly(OVERVIEW) }}><RotateCcw className="h-4 w-4" /><span className="hidden sm:inline">Vue générale</span></button>
        <button className="btn btn-ghost bg-black/50 px-3 py-2 text-sm text-white" onClick={() => setQuality(quality === 'high' ? 'low' : 'high')} aria-label={`Qualité graphique : ${quality === 'high' ? 'haute' : 'basse'}. Changer.`}>
          <Gauge className="h-4 w-4" /><span className="hidden sm:inline">Qualité : {quality === 'high' ? 'haute' : 'basse'}</span>
        </button>
        <button className="btn btn-ghost bg-black/50 px-3 py-2 text-sm text-white" onClick={() => setShowMap(!showMap)} aria-pressed={showMap} aria-label="Afficher la mini-carte"><Map className="h-4 w-4" /></button>
        <button className="btn btn-ghost bg-black/50 px-3 py-2 text-sm text-white" onClick={() => setTutorialSeen(false)} aria-label="Afficher l'aide"><HelpCircle className="h-4 w-4" /></button>
      </div>

      {showMap && <div className="absolute right-3 top-3"><Minimap exhibitions={exhibitions} /></div>}

      {/* Navigation simplifiée par boutons (souris, tactile, clavier) */}
      <DirectionPad onMove={move} />

      {/* Accès rapide aux salles (liste accessible au clavier) */}
      <nav aria-label="Accès rapide aux salles" className="absolute bottom-3 left-1/2 hidden max-w-[60vw] -translate-x-1/2 gap-2 overflow-x-auto md:flex scrollbar-thin">
        {exhibitions.map((e) => (
          <button key={e.slug} onClick={() => select(e.slug)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold text-white backdrop-blur ${selected === e.slug ? 'bg-white/20' : 'bg-black/50'}`}
            style={{ borderColor: e.color }}>{e.name}</button>
        ))}
      </nav>

      {/* Fenêtre informative de la salle sélectionnée */}
      <AnimatePresence>
        {current && (
          <motion.aside key={current.slug} role="dialog" aria-labelledby="room-title"
            initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}
            className="panel absolute inset-x-3 bottom-24 p-5 md:inset-x-auto md:bottom-auto md:right-3 md:top-52 md:w-96"
            style={{ background: 'rgba(5,8,22,0.85)', borderColor: current.color, color: '#f1f5ff' }}>
            <button onClick={() => select(null)} className="absolute right-3 top-3 text-white/70 hover:text-white" aria-label="Fermer"><X className="h-5 w-5" /></button>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: current.color }}>Salle {current.order} · {current.innovation_count} expositions</p>
            <h2 id="room-title" className="mt-1 font-display text-xl font-bold">{current.name}</h2>
            <p className="mt-1 text-sm italic text-cyan-100/80">{current.tagline}</p>
            <p className="mt-3 text-sm text-slate-300">{current.description}</p>
            <button className="btn btn-primary mt-4 w-full" onClick={() => enter(current)} disabled={entering} autoFocus>
              <DoorOpen className="h-5 w-5" /> {entering ? 'Entrée en cours…' : 'VISITER CETTE SALLE'}
            </button>
          </motion.aside>
        )}
      </AnimatePresence>

      {entering && <div className="pointer-events-none absolute inset-0 animate-[fadein_1.2s_ease-in_forwards] bg-night-950" style={{ animation: 'fadein 1.3s ease-in forwards' }} />}
      <style>{'@keyframes fadein{from{opacity:0}to{opacity:1}}'}</style>

      {!tutorialSeen && ready && <Tutorial onClose={() => setTutorialSeen(true)} touch={isMobile} />}
    </div>
  )
}

function DirectionPad({ onMove }: { onMove: (d: MoveDir | null) => void }) {
  const btn = (d: MoveDir, icon: React.ReactNode, label: string, cls = '') => (
    <button aria-label={label} className={`flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur active:bg-cyan-500/40 ${cls}`}
      onPointerDown={() => onMove(d)} onPointerUp={() => onMove(null)} onPointerLeave={() => onMove(null)} onPointerCancel={() => onMove(null)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onMove(d) }} onKeyUp={() => onMove(null)} onBlur={() => onMove(null)}>
      {icon}
    </button>
  )
  return (
    <div className="absolute bottom-3 left-3 select-none" role="group" aria-label="Commandes de déplacement">
      <div className="grid grid-cols-3 gap-1.5">
        {btn('rotateLeft', <RotateCcw className="h-4 w-4" />, 'Pivoter à gauche')}
        {btn('forward', <ArrowUp className="h-5 w-5" />, 'Avancer')}
        {btn('rotateRight', <RotateCw className="h-4 w-4" />, 'Pivoter à droite')}
        {btn('left', <ArrowLeft className="h-5 w-5" />, 'Aller à gauche')}
        {btn('back', <ArrowDown className="h-5 w-5" />, 'Reculer')}
        {btn('right', <ArrowRight className="h-5 w-5" />, 'Aller à droite')}
        {btn('zoomIn', <ZoomIn className="h-4 w-4" />, 'Zoomer')}
        <span />
        {btn('zoomOut', <ZoomOut className="h-4 w-4" />, 'Dézoomer')}
      </div>
    </div>
  )
}

function Tutorial({ onClose, touch }: { onClose: () => void; touch: boolean }) {
  const steps = [
    { t: 'Bienvenue dans la ville-musée', d: 'Six bâtiments racontent quarante ans de réussites humaines. Explorez librement !' },
    touch
      ? { t: 'Se déplacer', d: 'Un doigt pour tourner, deux doigts pour zoomer et déplacer. Les flèches en bas à gauche permettent aussi d\'avancer.' }
      : { t: 'Se déplacer', d: 'Glissez avec la souris pour tourner, molette pour zoomer, touches Z Q S D (ou W A S D / flèches) pour avancer. Clic droit pour translater.' },
    { t: 'Entrer dans une salle', d: 'Cliquez sur un bâtiment (ou sur la mini-carte), puis sur « VISITER CETTE SALLE ».' },
    { t: 'Besoin d\'aide ?', d: 'AURA, le guide du musée, répond à vos questions en bas à droite. Le bouton « ? » réaffiche ce tutoriel.' },
  ]
  const [i, setI] = useState(0)
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="tuto-title">
      <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="panel max-w-md p-6 text-white" style={{ background: 'rgba(5,8,22,0.92)' }}>
        <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">Tutoriel · {i + 1}/{steps.length}</p>
        <h2 id="tuto-title" className="mt-2 font-display text-xl font-bold">{steps[i].t}</h2>
        <p className="mt-2 text-slate-300">{steps[i].d}</p>
        <div className="mt-5 flex justify-between gap-2">
          <button className="btn btn-ghost text-white" onClick={onClose}>Passer</button>
          {i < steps.length - 1
            ? <button className="btn btn-primary" onClick={() => setI(i + 1)} autoFocus>Suivant</button>
            : <button className="btn btn-primary" onClick={onClose} autoFocus>Commencer la visite</button>}
        </div>
      </motion.div>
    </div>
  )
}

/** Mode 2D simplifié si WebGL n'est pas disponible. */
function Fallback2D({ exhibitions }: { exhibitions: Exhibition[] }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div role="note" className="panel mb-6 p-4 text-sm">Votre navigateur ne prend pas en charge WebGL : voici le plan du musée en version 2D. Toutes les salles et expositions restent accessibles.</div>
      <div className="grid-floor relative mx-auto aspect-square max-w-xl rounded-full border border-[var(--panel-border)]">
        {exhibitions.map((e) => (
          <Link key={e.slug} to={`/salles/${e.slug}`}
            className="absolute flex w-32 -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl border-2 bg-[var(--bg-soft)] p-2 text-center text-xs font-semibold"
            style={{ left: `${50 + e.position_x * 1.1}%`, top: `${50 + e.position_z * 1.1}%`, borderColor: e.color }}>
            {e.name}
          </Link>
        ))}
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-sm text-cyan-300">Esplanade 2046</span>
      </div>
    </div>
  )
}
