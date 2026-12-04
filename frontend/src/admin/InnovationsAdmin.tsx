import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { adminApi, api } from '../services/api'
import { useAsync } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, FictionBadge, Loader } from '../components/ui'
import type { Innovation, Source } from '../services/types'

const SHAPES = ['crystal', 'sphere', 'torus', 'helix', 'cube', 'ring', 'rocket', 'leaf']

type Form = {
  slug: string; name: string; year: number; exhibition_id: number; category_id: number | null; summary: string; description: string
  how_it_works: string; problem_solved: string; impact: string; inventor: string; is_fictional: boolean; sources: Source[]
  image_url: string | null; video_url: string | null; model_shape: string; featured: boolean
}

const EMPTY: Form = {
  slug: '', name: '', year: 2030, exhibition_id: 1, category_id: null, summary: '', description: '', how_it_works: '', problem_solved: '',
  impact: '', inventor: '', is_fictional: true, sources: [], image_url: null, video_url: null, model_shape: 'crystal', featured: false,
}

export const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 96)

export function InnovationsAdmin() {
  const { notify } = useAppStore()
  const { data, error, loading, reload } = useAsync(() => api.innovations({ limit: 200 }), [])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const { data: cats } = useAsync(() => api.categories(), [])
  const [editing, setEditing] = useState<{ id: number | null; form: Form } | null>(null)
  const [filter, setFilter] = useState('')

  async function remove(i: Innovation) {
    if (!confirm(`Supprimer définitivement « ${i.name} » ?`)) return
    try { await adminApi.deleteInnovation(i.id); notify('Innovation supprimée.', 'success'); reload() } catch (e) { notify((e as Error).message, 'error') }
  }

  const edit = (i: Innovation) => setEditing({
    id: i.id,
    form: { slug: i.slug, name: i.name, year: i.year, exhibition_id: i.exhibition_id, category_id: i.category_id, summary: i.summary, description: i.description,
      how_it_works: i.how_it_works, problem_solved: i.problem_solved, impact: i.impact, inventor: i.inventor, is_fictional: i.is_fictional,
      sources: i.sources, image_url: i.image_url, video_url: i.video_url, model_shape: i.model_shape, featured: i.featured },
  })

  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  const items = data.items.filter((i) => !filter || i.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Innovations ({data.total})</h1>
        <input className="input ml-auto w-56" placeholder="Filtrer…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrer les innovations" />
        <button className="btn btn-primary" onClick={() => setEditing({ id: null, form: { ...EMPTY, exhibition_id: rooms?.[0]?.id ?? 1 } })}><Plus className="h-4 w-4" />Ajouter</button>
      </div>
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted"><th className="p-3">Année</th><th>Nom</th><th>Salle</th><th>Nature</th><th className="p-3 text-right">Actions</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-t border-[var(--panel-border)]">
                <td className="p-3 font-mono">{i.year}</td>
                <td className="max-w-xs truncate">{i.name}</td>
                <td className="text-muted">{i.exhibition_name}</td>
                <td><FictionBadge fictional={i.is_fictional} /></td>
                <td className="whitespace-nowrap p-3 text-right">
                  <button className="btn btn-ghost px-2 py-1" onClick={() => edit(i)} aria-label={`Modifier ${i.name}`}><Pencil className="h-4 w-4" /></button>
                  <button className="btn btn-ghost ml-1 px-2 py-1 text-rose-300" onClick={() => remove(i)} aria-label={`Supprimer ${i.name}`}><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && rooms && cats && (
        <InnovationForm initial={editing.form} id={editing.id} rooms={rooms} cats={cats}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />
      )}
    </div>
  )
}

function InnovationForm({ initial, id, rooms, cats, onClose, onSaved }: {
  initial: Form; id: number | null; rooms: { id: number; name: string }[]; cats: { id: number; name: string; exhibition_id: number | null }[]
  onClose: () => void; onSaved: () => void
}) {
  const { notify } = useAppStore()
  const [f, setF] = useState<Form>(initial)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))

  async function upload(file: File) {
    try { const { url } = await adminApi.upload(file); set('image_url', url); notify('Image téléversée.', 'success') } catch (e) { notify((e as Error).message, 'error') }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (f.is_fictional !== f.year > 2026) { setErr('Règle éditoriale : fiction ⇔ année entre 2027 et 2046.'); return }
    if (!f.is_fictional && f.sources.length === 0) { setErr('Une réalisation historique doit citer au moins une source.'); return }
    setBusy(true)
    const payload = { ...f, slug: f.slug || slugify(f.name), video_url: f.video_url || null, image_url: f.image_url || null, sources: f.sources.filter((s) => s.label && s.url) }
    try {
      if (id) await adminApi.updateInnovation(id, payload); else await adminApi.createInnovation(payload)
      notify(id ? 'Innovation modifiée.' : 'Innovation créée.', 'success')
      onSaved()
    } catch (e2) { setErr((e2 as Error).message) } finally { setBusy(false) }
  }

  const txt = (k: keyof Form, label: string, area = false) => (
    <div className={area ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={`f-${k}`}>{label}</label>
      {area ? <textarea id={`f-${k}`} className="input min-h-20" value={(f[k] as string) ?? ''} onChange={(e) => set(k, e.target.value as never)} />
        : <input id={`f-${k}`} className="input" value={(f[k] as string) ?? ''} onChange={(e) => set(k, e.target.value as never)} />}
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="inv-form-title">
      <form onSubmit={submit} className="panel my-8 w-full max-w-3xl space-y-4 p-6" style={{ background: 'var(--bg-soft)' }}>
        <div className="flex items-center justify-between">
          <h2 id="inv-form-title" className="font-display text-xl font-bold">{id ? 'Modifier' : 'Nouvelle'} innovation</h2>
          <button type="button" onClick={onClose} aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        {err && <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-500/10 p-3 text-sm">{err}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {txt('name', 'Nom')}
          <div><label className="label" htmlFor="f-slug">Identifiant (slug)</label><input id="f-slug" className="input" value={f.slug} placeholder={slugify(f.name)} onChange={(e) => set('slug', slugify(e.target.value))} /></div>
          <div><label className="label" htmlFor="f-year">Année</label><input id="f-year" type="number" min={2006} max={2046} className="input" value={f.year} onChange={(e) => { const y = Number(e.target.value); set('year', y); set('is_fictional', y > 2026) }} /></div>
          <div className="flex items-end gap-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_fictional} onChange={(e) => set('is_fictional', e.target.checked)} className="h-4 w-4" />Fiction (2027-2046)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} className="h-4 w-4" />Mise en avant</label>
          </div>
          <div><label className="label" htmlFor="f-room">Salle</label>
            <select id="f-room" className="input" value={f.exhibition_id} onChange={(e) => set('exhibition_id', Number(e.target.value))}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          <div><label className="label" htmlFor="f-cat">Catégorie</label>
            <select id="f-cat" className="input" value={f.category_id ?? ''} onChange={(e) => set('category_id', e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>{cats.filter((c) => !c.exhibition_id || c.exhibition_id === f.exhibition_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          {txt('summary', 'Résumé (10-400 caractères)', true)}
          {txt('description', 'Description', true)}
          {txt('how_it_works', 'Fonctionnement', true)}
          {txt('problem_solved', 'Problème résolu', true)}
          {txt('impact', "Impact sur l'humanité", true)}
          {txt('inventor', f.is_fictional ? 'Porteur (imaginaire)' : 'Inventeur / organisation')}
          <div><label className="label" htmlFor="f-shape">Forme 3D</label>
            <select id="f-shape" className="input" value={f.model_shape} onChange={(e) => set('model_shape', e.target.value)}>{SHAPES.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label className="label" htmlFor="f-video">Vidéo (URL https, facultatif)</label><input id="f-video" className="input" value={f.video_url ?? ''} onChange={(e) => set('video_url', e.target.value)} /></div>
          <div>
            <span className="label">Image</span>
            <div className="flex items-center gap-2">
              <label className="btn btn-ghost cursor-pointer py-2 text-sm"><Upload className="h-4 w-4" />Téléverser<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
              {f.image_url && <><img src={f.image_url} alt="Aperçu" className="h-10 w-14 rounded object-cover" /><button type="button" className="text-xs underline" onClick={() => set('image_url', null)}>Retirer</button></>}
            </div>
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className="label">Sources (obligatoires pour l'historique)</legend>
          {f.sources.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input className="input" placeholder="Libellé" value={s.label} onChange={(e) => set('sources', f.sources.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} aria-label={`Libellé de la source ${i + 1}`} />
              <input className="input" placeholder="https://…" value={s.url} onChange={(e) => set('sources', f.sources.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} aria-label={`URL de la source ${i + 1}`} />
              <button type="button" className="btn btn-ghost px-2" onClick={() => set('sources', f.sources.filter((_, j) => j !== i))} aria-label="Retirer la source"><X className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost py-1.5 text-sm" onClick={() => set('sources', [...f.sources, { label: '', url: '' }])}><Plus className="h-4 w-4" />Ajouter une source</button>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  )
}
