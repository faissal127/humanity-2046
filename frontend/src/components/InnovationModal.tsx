import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Innovation } from '../services/types'
import { useAsync, useRecordVisit } from '../hooks'
import { api } from '../services/api'
import { FictionBadge } from './ui'
import { Illustration } from './Illustration'

/** Fenêtre détaillée d'une innovation (accessible : focus, Échap, rôle dialog). */
export function InnovationModal({ innovation, onClose, onNavigate }: {
  innovation: Innovation | null
  onClose: () => void
  onNavigate?: (i: Innovation) => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useRecordVisit('innovation', innovation?.slug)
  const { data: detail } = useAsync(() => (innovation ? api.innovation(innovation.slug) : Promise.resolve(null)), [innovation?.slug])

  useEffect(() => {
    if (!innovation) return
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus() }
  }, [innovation, onClose])

  return (
    <AnimatePresence>
      {innovation && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="inv-title"
            className="panel relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-b-none sm:rounded-2xl scrollbar-thin"
            style={{ background: 'var(--bg-soft)' }}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}>
            <button ref={closeRef} onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full bg-black/50 p-2 text-white" aria-label="Fermer la fiche">
              <X className="h-5 w-5" />
            </button>
            <div className="h-52 w-full sm:h-64"><Illustration innovation={innovation} /></div>
            <div className="space-y-5 p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono text-lg font-bold" style={{ color: innovation.exhibition_color }}>{innovation.year}</span>
                <FictionBadge fictional={innovation.is_fictional} />
                <span className="text-muted">· {innovation.exhibition_name}{innovation.category_name ? ` · ${innovation.category_name}` : ''}</span>
              </div>
              <h2 id="inv-title" className="font-display text-2xl font-bold">{innovation.name}</h2>
              {innovation.is_fictional && (
                <p className="rounded-lg border border-violet-400/40 bg-violet-500/10 p-3 text-sm">
                  Cette invention est une <strong>projection imaginée</strong> par le musée HUMANITY 2046. Elle ne décrit pas un fait historique.
                </p>
              )}
              <p className="text-lg">{innovation.summary}</p>
              <p className="text-muted">{innovation.description}</p>
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ['Fonctionnement', innovation.how_it_works],
                  ['Problème résolu', innovation.problem_solved],
                  ['Impact sur l\'humanité', innovation.impact],
                  [innovation.is_fictional ? 'Porteur (imaginaire)' : 'Inventeur / organisation', innovation.inventor],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-[var(--panel-border)] p-4">
                    <dt className="mb-1 text-xs font-bold uppercase tracking-wider text-cyan-300 light:text-cyan-700">{k}</dt>
                    <dd className="text-sm">{v}</dd>
                  </div>
                ))}
              </dl>
              {innovation.video_url && (
                <a className="btn btn-ghost" href={innovation.video_url} target="_blank" rel="noopener noreferrer">Voir la vidéo <ExternalLink className="h-4 w-4" /></a>
              )}
              {innovation.sources.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Sources et références</h3>
                  <ul className="space-y-1 text-sm">
                    {innovation.sources.map((s) => (
                      <li key={s.url}><a className="inline-flex items-center gap-1 text-cyan-300 underline-offset-2 hover:underline light:text-cyan-700" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}<ExternalLink className="h-3 w-3" aria-hidden /></a></li>
                    ))}
                  </ul>
                </div>
              )}
              {detail?.related && detail.related.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-muted">Découvrir d'autres innovations</h3>
                  <div className="flex flex-wrap gap-2">
                    {detail.related.map((r) => onNavigate ? (
                      <button key={r.slug} className="btn btn-ghost text-sm" onClick={() => onNavigate(r)}>{r.name} · {r.year}</button>
                    ) : (
                      <Link key={r.slug} className="btn btn-ghost text-sm" to={`/innovations/${r.slug}`} onClick={onClose}>{r.name} · {r.year}</Link>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2 border-t border-[var(--panel-border)] pt-4">
                <Link className="btn btn-ghost text-sm" to={`/innovations/${innovation.slug}`} onClick={onClose}>Page dédiée</Link>
                <Link className="btn btn-ghost text-sm" to={`/salles/${innovation.exhibition_slug}`} onClick={onClose}>Aller à la salle</Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
