import { adminApi } from '../services/api'
import { useAsync } from '../hooks'
import { ErrorBox, Loader } from '../components/ui'

function Bars({ data, color = '#22d3ee' }: { data: { name?: string; date?: string; count: number }[]; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.name ?? d.date} className="text-xs">
          <div className="flex justify-between gap-2"><span className="truncate">{d.name ?? d.date}</span><span className="font-mono">{d.count}</span></div>
          <div className="mt-0.5 h-2 rounded bg-white/10"><div className="h-2 rounded" style={{ width: `${(d.count / max) * 100}%`, background: color }} /></div>
        </li>
      ))}
      {data.length === 0 && <li className="text-sm text-muted">Pas encore de données.</li>}
    </ul>
  )
}

export function Dashboard() {
  const { data: s, error, loading, reload } = useAsync(() => adminApi.stats(), [])
  if (loading) return <Loader />
  if (error || !s) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  const kpis = [
    ['Utilisateurs', s.users], ['Innovations', s.innovations], ['Visites', s.visits], ['Quiz joués', s.quiz_attempts],
    ['Score moyen', `${s.average_score}%`], ['Propositions en attente', s.proposals_pending],
  ]
  return (
    <div>
      <h1 className="mb-4 font-display text-2xl font-bold">Statistiques</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(([k, v]) => (
          <div key={k} className="panel p-4"><p className="font-display text-2xl font-bold text-gradient">{v}</p><p className="text-xs text-muted">{k}</p></div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="panel p-4"><h2 className="mb-3 font-semibold">Visites par salle</h2><Bars data={s.visits_by_room} /></div>
        <div className="panel p-4"><h2 className="mb-3 font-semibold">Innovations les plus consultées</h2><Bars data={s.top_innovations} color="#a78bfa" /></div>
        <div className="panel p-4"><h2 className="mb-3 font-semibold">Visites (14 derniers jours)</h2><Bars data={s.visits_per_day} color="#34d399" /></div>
      </div>
    </div>
  )
}
