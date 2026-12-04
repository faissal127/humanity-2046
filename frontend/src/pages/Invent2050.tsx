import { useState, type FormEvent } from 'react'
import { Lightbulb, Send, Star } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { Empty, PageHeader } from '../components/ui'

export const DOMAINS: Record<string, string> = {
  'technologies-ia': 'Technologies & IA', 'medecine-sante': 'Médecine & Santé', 'environnement-climat': 'Environnement & Climat',
  'transports-mobilite': 'Transports & Mobilité', 'espace-sciences': 'Espace & Sciences', 'reussites-humaines': 'Réussites humaines & sociales',
}

const LIMITS = { name: [3, 120], problem: [10, 2000], solution: [10, 3000], impact: [10, 2000] } as const

/** Validation côté client (le serveur revalide systématiquement). */
export function validateProposal(f: Record<string, string>, image: File | null): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const [k, [min, max]] of Object.entries(LIMITS)) {
    const v = (f[k] ?? '').trim()
    if (v.length < min || v.length > max) errors[k] = `Entre ${min} et ${max} caractères.`
  }
  if (!DOMAINS[f.domain]) errors.domain = 'Choisissez un domaine.'
  if (image) {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) errors.image = 'Format PNG, JPEG ou WEBP uniquement.'
    else if (image.size > 2 * 1024 * 1024) errors.image = 'Image trop lourde (2 Mo maximum).'
  }
  return errors
}

export default function Invent2050() {
  useDocumentTitle('Et si nous inventions 2050 ?')
  const { user, notify } = useAppStore()
  const { data: gallery, reload } = useAsync(() => api.proposals(), [])
  const [form, setForm] = useState({ name: '', domain: '', problem: '', solution: '', impact: '', author_name: '' })
  const [image, setImage] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errs = validateProposal(form, image)
    setErrors(errs)
    if (Object.keys(errs).length) return
    const fd = new FormData()
    Object.entries(form).forEach(([k, v]) => fd.append(k, v.trim()))
    if (image) fd.append('image', image)
    setSending(true)
    try {
      await api.submitProposal(fd)
      setSent(true)
      setForm({ name: '', domain: '', problem: '', solution: '', impact: '', author_name: '' })
      setImage(null)
      notify('Merci ! Votre invention sera publiée après modération.', 'success')
      reload()
    } catch (err) {
      notify((err as Error).message, 'error')
    } finally {
      setSending(false)
    }
  }

  const field = (k: keyof typeof form, label: string, area = false, max = 2000) => (
    <div>
      <label htmlFor={k} className="label">{label}</label>
      {area
        ? <textarea id={k} className="input min-h-24" maxLength={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined} />
        : <input id={k} className="input" maxLength={max} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined} />}
      {errors[k] && <p id={`${k}-err`} className="mt-1 text-xs text-rose-400">{errors[k]}</p>}
    </div>
  )

  return (
    <div className="pb-16">
      <PageHeader kicker="Participation citoyenne" title="Et si nous inventions 2050 ?">
        Le musée s'arrête en 2046… à vous d'imaginer la suite ! Proposez une invention : après modération, elle rejoindra la galerie des idées.
      </PageHeader>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-5">
        <form onSubmit={submit} className="panel space-y-4 p-5 lg:col-span-2" noValidate>
          <h2 className="flex items-center gap-2 font-display font-bold"><Lightbulb className="h-5 w-5 text-amber-300" />Votre invention</h2>
          {sent && <p role="status" className="rounded-lg border border-emerald-400/50 bg-emerald-500/10 p-3 text-sm">Proposition reçue ! Elle est en attente de modération.</p>}
          {field('name', "Nom de l'invention", false, 120)}
          <div>
            <label htmlFor="domain" className="label">Domaine</label>
            <select id="domain" className="input" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} aria-invalid={!!errors.domain}>
              <option value="">Choisir…</option>
              {Object.entries(DOMAINS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {errors.domain && <p className="mt-1 text-xs text-rose-400">{errors.domain}</p>}
          </div>
          {field('problem', 'Problème à résoudre', true)}
          {field('solution', 'Description de la solution', true, 3000)}
          {field('impact', "Impact attendu sur l'humanité", true)}
          {!user && field('author_name', 'Votre prénom ou pseudo (facultatif)', false, 40)}
          <div>
            <label htmlFor="image" className="label">Image (facultative, PNG/JPEG/WEBP, 2 Mo max)</label>
            <input id="image" type="file" accept="image/png,image/jpeg,image/webp" className="input" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
            {errors.image && <p className="mt-1 text-xs text-rose-400">{errors.image}</p>}
          </div>
          <button className="btn btn-primary w-full" disabled={sending}><Send className="h-4 w-4" />{sending ? 'Envoi…' : 'Proposer mon invention'}</button>
        </form>
        <section className="lg:col-span-3" aria-labelledby="gal-title">
          <h2 id="gal-title" className="mb-4 font-display text-xl font-bold">Galerie des idées</h2>
          {gallery && gallery.length === 0 && <Empty>La galerie attend vos idées !</Empty>}
          <div className="grid gap-4 sm:grid-cols-2">
            {gallery?.map((p) => (
              <article key={p.id} className={`panel overflow-hidden ${p.featured ? 'border-amber-300/60' : ''}`}>
                {p.image_url && <img src={p.image_url} alt={`Illustration de ${p.name}`} className="h-36 w-full object-cover" loading="lazy" />}
                <div className="p-4">
                  <p className="flex items-center gap-2 text-xs text-muted">{DOMAINS[p.domain] ?? p.domain}{p.featured && <span className="flex items-center gap-1 text-amber-300"><Star className="h-3 w-3" />Coup de cœur</span>}</p>
                  <h3 className="mt-1 font-bold">{p.name}</h3>
                  <p className="mt-2 text-sm"><strong>Problème :</strong> <span className="text-muted">{p.problem}</span></p>
                  <p className="mt-1 text-sm"><strong>Solution :</strong> <span className="text-muted">{p.solution}</span></p>
                  <p className="mt-1 text-sm"><strong>Impact :</strong> <span className="text-muted">{p.impact}</span></p>
                  <p className="mt-3 text-xs text-muted">Proposé par {p.author_name}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
