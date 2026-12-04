import { useState } from 'react'
import { Check, Star, Trash2, X } from 'lucide-react'
import { adminApi } from '../services/api'
import { useAsync } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { Empty, ErrorBox, Loader } from '../components/ui'
import { DOMAINS } from '../pages/Invent2050'
import type { Proposal } from '../services/types'

export function ProposalsAdmin() {
  const { notify } = useAppStore()
  const [status, setStatus] = useState('pending')
  const { data, error, loading, reload } = useAsync(() => adminApi.proposals(status || undefined), [status])
  const [notes, setNotes] = useState<Record<number, string>>({})

  async function moderate(p: Proposal, next: string, featured = false) {
    try { await adminApi.moderate(p.id, { status: next, moderation_note: notes[p.id] ?? '', featured }); notify('Proposition modérée.', 'success'); reload() }
    catch (e) { notify((e as Error).message, 'error') }
  }
  async function remove(p: Proposal) {
    if (!confirm(`Supprimer définitivement « ${p.name} » ?`)) return
    try { await adminApi.deleteProposal(p.id); notify('Proposition supprimée.', 'success'); reload() } catch (e) { notify((e as Error).message, 'error') }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Modération « Inventons 2050 »</h1>
        <div className="ml-auto flex gap-1" role="group" aria-label="Filtre de statut">
          {[['pending', 'En attente'], ['approved', 'Publiées'], ['rejected', 'Refusées'], ['', 'Toutes']].map(([k, l]) => (
            <button key={k} onClick={() => setStatus(k)} aria-pressed={status === k} className={`rounded-full border px-3 py-1 text-xs ${status === k ? 'border-cyan-400 bg-cyan-400/15' : 'border-[var(--panel-border)]'}`}>{l}</button>
          ))}
        </div>
      </div>
      {loading && <Loader />}
      {error && <ErrorBox message={error} onRetry={reload} />}
      {data && data.length === 0 && <Empty>Aucune proposition.</Empty>}
      <div className="space-y-3">
        {data?.map((p) => (
          <article key={p.id} className="panel p-4">
            <div className="flex flex-wrap items-start gap-3">
              {p.image_url && <img src={p.image_url} alt="" className="h-20 w-28 rounded object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">{DOMAINS[p.domain] ?? p.domain} · par {p.author_name} · {new Date(p.created_at).toLocaleDateString('fr-FR')} · <strong>{p.status}</strong>{p.featured ? ' · coup de cœur' : ''}</p>
                <h2 className="font-bold">{p.name}</h2>
                <p className="mt-1 text-sm"><strong>Problème :</strong> {p.problem}</p>
                <p className="text-sm"><strong>Solution :</strong> {p.solution}</p>
                <p className="text-sm"><strong>Impact :</strong> {p.impact}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input className="input max-w-xs py-1.5 text-sm" placeholder="Note de modération (facultatif)" maxLength={300} value={notes[p.id] ?? p.moderation_note} onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })} aria-label="Note de modération" />
              <button className="btn btn-ghost py-1.5 text-sm text-emerald-300" onClick={() => moderate(p, 'approved')}><Check className="h-4 w-4" />Publier</button>
              <button className="btn btn-ghost py-1.5 text-sm text-amber-300" onClick={() => moderate(p, 'approved', true)}><Star className="h-4 w-4" />Coup de cœur</button>
              <button className="btn btn-ghost py-1.5 text-sm text-rose-300" onClick={() => moderate(p, 'rejected')}><X className="h-4 w-4" />Refuser</button>
              <button className="btn btn-ghost ml-auto px-2 py-1.5" onClick={() => remove(p)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

export function UsersAdmin({ currentId }: { currentId: number }) {
  const { notify } = useAppStore()
  const { data, error, loading, reload } = useAsync(() => adminApi.users(), [])
  async function update(id: number, patch: { role?: string; is_active?: boolean }) {
    try { await adminApi.updateUser(id, patch); notify('Utilisateur mis à jour.', 'success'); reload() } catch (e) { notify((e as Error).message, 'error') }
  }
  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <h1 className="mb-4 font-display text-2xl font-bold">Utilisateurs</h1>
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted"><th className="p-3">Pseudo</th><th>Email</th><th>Rôle</th><th>Statut</th><th>Inscrit le</th></tr></thead>
          <tbody>
            {data.map((u) => (
              <tr key={u.id} className="border-t border-[var(--panel-border)]">
                <td className="p-3">{u.username}{u.id === currentId && ' (vous)'}</td>
                <td className="text-muted">{u.email}</td>
                <td>
                  <select className="input w-auto py-1 text-sm" value={u.role} disabled={u.id === currentId} onChange={(e) => update(u.id, { role: e.target.value })} aria-label={`Rôle de ${u.username}`}>
                    <option value="user">Visiteur</option><option value="editor">Éditeur</option><option value="admin">Administrateur</option>
                  </select>
                </td>
                <td>
                  <button className={`btn py-1 text-xs ${u.is_active ? 'btn-ghost' : 'btn-danger'}`} disabled={u.id === currentId} onClick={() => update(u.id, { is_active: !u.is_active })}>{u.is_active ? 'Actif' : 'Désactivé'}</button>
                </td>
                <td className="text-muted">{new Date(u.created_at).toLocaleDateString('fr-FR')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AuditAdmin() {
  const { data, error, loading, reload } = useAsync(() => adminApi.audit(), [])
  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <h1 className="mb-4 font-display text-2xl font-bold">Journal d'audit</h1>
      <div className="panel overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="text-left text-muted"><th className="p-2">Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>Détails</th><th>IP</th></tr></thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.id} className="border-t border-[var(--panel-border)]">
                <td className="whitespace-nowrap p-2">{new Date(a.created_at).toLocaleString('fr-FR')}</td><td>#{a.user_id}</td><td>{a.action}</td><td>{a.entity} {a.entity_id}</td><td className="max-w-xs truncate">{a.details}</td><td>{a.ip}</td>
              </tr>
            ))}
            {data.length === 0 && <tr><td colSpan={6} className="p-3 text-muted">Aucune opération enregistrée.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
