import { useState } from 'react'
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { adminApi, api } from '../services/api'
import { useAsync } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, Loader } from '../components/ui'
import type { Category, Exhibition } from '../services/types'
import { slugify } from './InnovationsAdmin'

export function ExhibitionsAdmin() {
  const { notify } = useAppStore()
  const { data, error, loading, reload } = useAsync(() => api.exhibitions(), [])
  const [edit, setEdit] = useState<Exhibition | null>(null)
  async function save() {
    if (!edit) return
    try {
      await adminApi.updateExhibition(edit.id, { name: edit.name, tagline: edit.tagline, description: edit.description, color: edit.color })
      notify('Salle mise à jour.', 'success'); setEdit(null); reload()
    } catch (e) { notify((e as Error).message, 'error') }
  }
  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <h1 className="mb-4 font-display text-2xl font-bold">Salles d'exposition</h1>
      <div className="space-y-3">
        {data.map((e) => edit?.id === e.id ? (
          <div key={e.id} className="panel grid gap-3 p-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="ex-name">Nom</label><input id="ex-name" className="input" value={edit.name} onChange={(ev) => setEdit({ ...edit, name: ev.target.value })} /></div>
            <div><label className="label" htmlFor="ex-color">Couleur</label><input id="ex-color" type="color" className="input h-10 p-1" value={edit.color} onChange={(ev) => setEdit({ ...edit, color: ev.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="ex-tag">Accroche</label><input id="ex-tag" className="input" value={edit.tagline} onChange={(ev) => setEdit({ ...edit, tagline: ev.target.value })} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="ex-desc">Description</label><textarea id="ex-desc" className="input min-h-24" value={edit.description} onChange={(ev) => setEdit({ ...edit, description: ev.target.value })} /></div>
            <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary" onClick={save}><Save className="h-4 w-4" />Enregistrer</button><button className="btn btn-ghost" onClick={() => setEdit(null)}>Annuler</button></div>
          </div>
        ) : (
          <div key={e.id} className="panel flex items-center gap-3 p-4">
            <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden />
            <div className="min-w-0 flex-1"><p className="font-semibold">{e.name}</p><p className="truncate text-xs text-muted">{e.tagline} · {e.innovation_count} innovations · architecture « {e.architecture} »</p></div>
            <button className="btn btn-ghost px-2 py-1" onClick={() => setEdit(e)} aria-label={`Modifier ${e.name}`}><Pencil className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CategoriesAdmin() {
  const { notify } = useAppStore()
  const { data, error, loading, reload } = useAsync(() => api.categories(), [])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const [form, setForm] = useState<{ id: number | null; name: string; slug: string; exhibition_id: number | null } | null>(null)

  async function save() {
    if (!form) return
    const payload = { name: form.name, slug: form.slug || slugify(form.name), exhibition_id: form.exhibition_id }
    try {
      if (form.id) await adminApi.updateCategory(form.id, payload); else await adminApi.createCategory(payload)
      notify('Catégorie enregistrée.', 'success'); setForm(null); reload()
    } catch (e) { notify((e as Error).message, 'error') }
  }
  async function remove(c: Category) {
    if (!confirm(`Supprimer la catégorie « ${c.name} » ? Les innovations liées resteront, sans catégorie.`)) return
    try { await adminApi.deleteCategory(c.id); notify('Catégorie supprimée.', 'success'); reload() } catch (e) { notify((e as Error).message, 'error') }
  }
  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Catégories</h1>
        <button className="btn btn-primary ml-auto" onClick={() => setForm({ id: null, name: '', slug: '', exhibition_id: rooms?.[0]?.id ?? null })}><Plus className="h-4 w-4" />Ajouter</button>
      </div>
      {form && (
        <div className="panel mb-4 grid gap-3 p-4 sm:grid-cols-4">
          <div className="sm:col-span-2"><label className="label" htmlFor="c-name">Nom</label><input id="c-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="c-room">Salle</label>
            <select id="c-room" className="input" value={form.exhibition_id ?? ''} onChange={(e) => setForm({ ...form, exhibition_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">—</option>{rooms?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select></div>
          <div className="flex items-end gap-2"><button className="btn btn-primary" onClick={save}><Save className="h-4 w-4" /></button><button className="btn btn-ghost" onClick={() => setForm(null)} aria-label="Annuler"><X className="h-4 w-4" /></button></div>
        </div>
      )}
      <div className="panel divide-y divide-[var(--panel-border)]">
        {data.map((c) => (
          <div key={c.id} className="flex items-center gap-3 p-3 text-sm">
            <span className="flex-1">{c.name}</span>
            <span className="text-xs text-muted">{rooms?.find((r) => r.id === c.exhibition_id)?.name ?? '—'}</span>
            <button className="btn btn-ghost px-2 py-1" onClick={() => setForm({ id: c.id, name: c.name, slug: c.slug, exhibition_id: c.exhibition_id })} aria-label={`Modifier ${c.name}`}><Pencil className="h-4 w-4" /></button>
            <button className="btn btn-ghost px-2 py-1 text-rose-300" onClick={() => remove(c)} aria-label={`Supprimer ${c.name}`}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
