import { Link } from 'react-router-dom'
import { Atom, Award, Compass, Cpu, HeartHandshake, Leaf, Lock } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, Loader, PageHeader } from '../components/ui'

const BADGE_ICONS: Record<string, typeof Award> = { compass: Compass, cpu: Cpu, leaf: Leaf, atom: Atom, 'heart-handshake': HeartHandshake }

export default function Passport() {
  useDocumentTitle('Passeport temporel')
  const { user } = useAppStore()
  const { data: p, error, loading, reload } = useAsync(() => api.passport(), [user?.id])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  if (loading) return <Loader />
  if (error || !p) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  const owned = new Set(p.badges.map((b) => b.code))

  return (
    <div className="pb-16">
      <PageHeader kicker="Passeport temporel" title={p.username ? `Passeport de ${p.username}` : 'Mon passeport de visiteur'}>
        {p.mode === 'guest'
          ? <>Mode visiteur sans inscription : votre progression est liée à ce navigateur. <Link to="/inscription" className="text-cyan-300 underline light:text-cyan-700">Créez un compte</Link> pour la conserver (elle sera automatiquement rattachée).</>
          : 'Votre progression est sauvegardée sur votre compte.'}
      </PageHeader>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:grid-cols-3">
        <section className="panel p-5 lg:col-span-3" aria-label="Progression">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold">Progression globale</h2>
            <span className="font-display text-2xl font-bold text-gradient">{p.progress_percent}%</span>
          </div>
          <div className="mt-3 h-3 rounded-full bg-white/10" role="progressbar" aria-valuenow={p.progress_percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-3 rounded-full bg-gradient-to-r from-cyan-400 to-violet-400" style={{ width: `${p.progress_percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">{p.rooms_visited.length}/{p.total_rooms} salles visitées · {p.innovations_discovered.length}/{p.total_innovations} innovations découvertes · {p.scores.length} quiz joués</p>
        </section>

        <section className="panel p-5" aria-labelledby="rooms-h">
          <h2 id="rooms-h" className="font-display font-bold">Salles visitées</h2>
          <ul className="mt-3 space-y-2">
            {rooms?.map((r) => {
              const done = p.rooms_visited.includes(r.slug)
              return (
                <li key={r.slug} className="flex items-center gap-2 text-sm">
                  <span className={`h-3 w-3 rounded-full ${done ? '' : 'opacity-25'}`} style={{ background: r.color }} aria-hidden />
                  <Link to={`/salles/${r.slug}`} className={done ? '' : 'text-muted'}>{r.name}</Link>
                  <span className="ml-auto text-xs">{done ? '✓ visitée' : 'à découvrir'}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel p-5 lg:col-span-2" aria-labelledby="badges-h">
          <h2 id="badges-h" className="font-display font-bold">Badges</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {p.all_badges.map((b) => {
              const Icon = BADGE_ICONS[b.icon] ?? Award
              const has = owned.has(b.code)
              return (
                <li key={b.code} className={`flex items-center gap-3 rounded-xl border p-3 ${has ? 'border-amber-300/60 bg-amber-300/10' : 'border-[var(--panel-border)] opacity-60'}`}>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${has ? 'bg-amber-300/25 text-amber-200' : 'bg-white/5'}`}>
                    {has ? <Icon className="h-6 w-6" aria-hidden /> : <Lock className="h-5 w-5" aria-hidden />}
                  </span>
                  <div>
                    <p className="font-semibold">{b.name} <span className="sr-only">{has ? '(obtenu)' : '(verrouillé)'}</span></p>
                    <p className="text-xs text-muted">{b.description}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel p-5 lg:col-span-2" aria-labelledby="scores-h">
          <h2 id="scores-h" className="font-display font-bold">Scores aux quiz</h2>
          {p.scores.length === 0 ? <p className="mt-2 text-sm text-muted">Aucun quiz joué. <Link className="text-cyan-300 underline light:text-cyan-700" to="/quiz">Jouer maintenant</Link></p> : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1">Quiz</th><th>Score</th><th>Date</th></tr></thead>
              <tbody>{p.scores.map((s, i) => (
                <tr key={i} className="border-t border-[var(--panel-border)]"><td className="py-1.5">{s.quiz_title}</td><td>{s.score}/{s.total} ({s.percent}%)</td><td className="text-muted">{new Date(s.created_at).toLocaleDateString('fr-FR')}</td></tr>
              ))}</tbody>
            </table>
          )}
        </section>

        <section className="panel p-5" aria-labelledby="hist-h">
          <h2 id="hist-h" className="font-display font-bold">Historique de visite</h2>
          {p.history.length === 0 ? <p className="mt-2 text-sm text-muted">Votre voyage commence ici. <Link to="/musee" className="text-cyan-300 underline light:text-cyan-700">Entrer dans le musée</Link></p> : (
            <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto text-sm scrollbar-thin">
              {p.history.map((h, i) => (
                <li key={i} className="flex justify-between gap-2"><span className="truncate">{h.kind === 'room' ? '🏛️' : '💡'} {h.label}</span><span className="shrink-0 text-xs text-muted">{new Date(h.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
