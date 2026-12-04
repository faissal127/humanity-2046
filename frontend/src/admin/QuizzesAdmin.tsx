import { useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { adminApi, api } from '../services/api'
import { useAsync } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, Loader } from '../components/ui'
import { slugify } from './InnovationsAdmin'

interface QAnswer { text: string; is_correct: boolean }
interface QQuestion { text: string; explanation: string; answers: QAnswer[] }
interface QForm { id: number | null; slug: string; title: string; description: string; difficulty: string; exhibition_id: number | null; time_limit_seconds: number | null; is_published: boolean; questions: QQuestion[] }

const newQuestion = (): QQuestion => ({ text: '', explanation: '', answers: [{ text: '', is_correct: true }, { text: '', is_correct: false }] })

export function QuizzesAdmin() {
  const { notify } = useAppStore()
  const { data, error, loading, reload } = useAsync(() => adminApi.quizzes(), [])
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const [form, setForm] = useState<QForm | null>(null)
  const [err, setErr] = useState('')

  async function save() {
    if (!form) return
    setErr('')
    const { id, ...rest } = form
    const payload = { ...rest, slug: form.slug || slugify(form.title) }
    try {
      if (id) await adminApi.updateQuiz(id, payload); else await adminApi.createQuiz(payload)
      notify('Quiz enregistré.', 'success'); setForm(null); reload()
    } catch (e) { setErr((e as Error).message) }
  }
  async function remove(q: { id: number; title: string }) {
    if (!confirm(`Supprimer le quiz « ${q.title} » et ses scores ?`)) return
    try { await adminApi.deleteQuiz(q.id); notify('Quiz supprimé.', 'success'); reload() } catch (e) { notify((e as Error).message, 'error') }
  }
  const updQ = (i: number, patch: Partial<QQuestion>) => form && setForm({ ...form, questions: form.questions.map((q, j) => j === i ? { ...q, ...patch } : q) })

  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Erreur'} onRetry={reload} />
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Quiz</h1>
        <button className="btn btn-primary ml-auto" onClick={() => setForm({ id: null, slug: '', title: '', description: '', difficulty: 'moyen', exhibition_id: null, time_limit_seconds: null, is_published: true, questions: [newQuestion()] })}><Plus className="h-4 w-4" />Nouveau quiz</button>
      </div>
      <div className="panel divide-y divide-[var(--panel-border)]">
        {data.map((q) => (
          <div key={q.id} className="flex items-center gap-3 p-3 text-sm">
            <span className="flex-1">{q.title} <span className="text-xs text-muted">· {q.difficulty} · {q.questions.length} questions {q.is_published ? '' : '· brouillon'}</span></span>
            <button className="btn btn-ghost px-2 py-1" aria-label={`Modifier ${q.title}`} onClick={() => setForm({ id: q.id, slug: q.slug, title: q.title, description: q.description, difficulty: q.difficulty, exhibition_id: q.exhibition_id, time_limit_seconds: q.time_limit_seconds, is_published: q.is_published,
              questions: q.questions.map((x: any) => ({ text: x.text, explanation: x.explanation, answers: x.answers.map((a: any) => ({ text: a.text, is_correct: a.is_correct })) })) })}><Pencil className="h-4 w-4" /></button>
            <button className="btn btn-ghost px-2 py-1 text-rose-300" aria-label={`Supprimer ${q.title}`} onClick={() => remove(q)}><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Édition du quiz">
          <div className="panel my-8 w-full max-w-3xl space-y-4 p-6" style={{ background: 'var(--bg-soft)' }}>
            <div className="flex items-center justify-between"><h2 className="font-display text-xl font-bold">{form.id ? 'Modifier' : 'Nouveau'} quiz</h2><button onClick={() => setForm(null)} aria-label="Fermer"><X className="h-5 w-5" /></button></div>
            {err && <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-500/10 p-3 text-sm">{err}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="q-title">Titre</label><input id="q-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
              <div><label className="label" htmlFor="q-diff">Difficulté</label><select id="q-diff" className="input" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}><option>facile</option><option>moyen</option><option>difficile</option></select></div>
              <div><label className="label" htmlFor="q-room">Salle liée (badges)</label><select id="q-room" className="input" value={form.exhibition_id ?? ''} onChange={(e) => setForm({ ...form, exhibition_id: e.target.value ? Number(e.target.value) : null })}><option value="">Aucune (transversal)</option>{rooms?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
              <div><label className="label" htmlFor="q-time">Chronomètre (secondes, vide = aucun)</label><input id="q-time" type="number" min={30} max={3600} className="input" value={form.time_limit_seconds ?? ''} onChange={(e) => setForm({ ...form, time_limit_seconds: e.target.value ? Number(e.target.value) : null })} /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="q-desc">Description</label><input id="q-desc" className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />Publié</label>
            </div>
            {form.questions.map((q, i) => (
              <fieldset key={i} className="space-y-2 rounded-xl border border-[var(--panel-border)] p-4">
                <legend className="px-1 text-sm font-semibold">Question {i + 1}</legend>
                <input className="input" placeholder="Intitulé" value={q.text} onChange={(e) => updQ(i, { text: e.target.value })} aria-label={`Intitulé de la question ${i + 1}`} />
                {q.answers.map((a, j) => (
                  <div key={j} className="flex items-center gap-2">
                    <input type="radio" name={`correct-${i}`} checked={a.is_correct} onChange={() => updQ(i, { answers: q.answers.map((x, k) => ({ ...x, is_correct: k === j })) })} aria-label={`Réponse ${j + 1} correcte`} />
                    <input className="input" placeholder={`Réponse ${j + 1}`} value={a.text} onChange={(e) => updQ(i, { answers: q.answers.map((x, k) => k === j ? { ...x, text: e.target.value } : x) })} aria-label={`Texte de la réponse ${j + 1}`} />
                    {q.answers.length > 2 && <button type="button" className="btn btn-ghost px-2" onClick={() => updQ(i, { answers: q.answers.filter((_, k) => k !== j).map((x, k, arr) => ({ ...x, is_correct: arr.some((y) => y.is_correct) ? x.is_correct : k === 0 })) })} aria-label="Retirer la réponse"><X className="h-4 w-4" /></button>}
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  {q.answers.length < 6 && <button type="button" className="btn btn-ghost py-1 text-xs" onClick={() => updQ(i, { answers: [...q.answers, { text: '', is_correct: false }] })}>+ Réponse</button>}
                  {form.questions.length > 1 && <button type="button" className="btn btn-ghost py-1 text-xs text-rose-300" onClick={() => setForm({ ...form, questions: form.questions.filter((_, k) => k !== i) })}>Supprimer la question</button>}
                </div>
                <textarea className="input" placeholder="Explication de la bonne réponse" value={q.explanation} onChange={(e) => updQ(i, { explanation: e.target.value })} aria-label={`Explication de la question ${i + 1}`} />
              </fieldset>
            ))}
            <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...form, questions: [...form.questions, newQuestion()] })}><Plus className="h-4 w-4" />Ajouter une question</button>
            <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setForm(null)}>Annuler</button><button className="btn btn-primary" onClick={save}>Enregistrer</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
