import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Sparkles } from 'lucide-react'

export function Loader({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-16 text-muted">
      <Loader2 className="h-6 w-6 animate-spin text-cyan-300" aria-hidden />
      <span>{label}</span>
    </div>
  )
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel mx-auto my-8 flex max-w-xl flex-col items-center gap-3 p-6 text-center">
      <AlertTriangle className="h-8 w-8 text-amber-400" aria-hidden />
      <p>{message}</p>
      {onRetry && <button className="btn btn-ghost" onClick={onRetry}>Réessayer</button>}
    </div>
  )
}

/** Indicateur obligatoire : historique documenté vs fiction du musée. */
export function FictionBadge({ fictional, className = '' }: { fictional: boolean; className?: string }) {
  return fictional ? (
    <span className={`inline-flex items-center gap-1 rounded-full border border-violet-400/50 bg-violet-500/15 px-2.5 py-0.5 text-xs font-semibold text-violet-200 light:text-violet-800 ${className}`}
      title="Invention imaginée par le musée pour la période 2027-2046 : ce n'est pas un fait historique.">
      <Sparkles className="h-3 w-3" aria-hidden /> Fiction 2027-2046
    </span>
  ) : (
    <span className={`inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200 light:text-emerald-800 ${className}`}
      title="Réalisation historique documentée (2006-2026), avec sources.">
      <CheckCircle2 className="h-3 w-3" aria-hidden /> Historique
    </span>
  )
}

export function PageHeader({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6">
      {kicker && <p className="mb-2 font-display text-xs uppercase tracking-[0.3em] text-cyan-300 light:text-cyan-700">{kicker}</p>}
      <h1 className="font-display text-3xl font-bold sm:text-4xl"><span className="text-gradient">{title}</span></h1>
      {children && <div className="mt-3 max-w-3xl text-muted">{children}</div>}
    </header>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="panel p-6 text-center text-muted">{children}</p>
}
