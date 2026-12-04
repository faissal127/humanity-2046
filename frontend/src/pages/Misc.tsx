import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Building2, Clock, Map } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { PageHeader } from '../components/ui'
import { Chat } from '../assistant/Chat'

export function passwordIssues(p: string): string[] {
  const out: string[] = []
  if (p.length < 10) out.push('10 caractères minimum')
  if (!/[a-z]/.test(p)) out.push('une minuscule')
  if (!/[A-Z]/.test(p)) out.push('une majuscule')
  if (!/\d/.test(p)) out.push('un chiffre')
  return out
}

export function Login() {
  useDocumentTitle('Connexion')
  const { setUser, notify } = useAppStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const u = await api.login(email.trim(), password)
      setUser(u)
      notify(`Bienvenue ${u.username} !`, 'success')
      navigate(u.must_change_password ? '/mot-de-passe' : (u.role === 'user' ? '/passeport' : '/admin'))
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <AuthCard title="Connexion">
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-500/10 p-3 text-sm">{error}</p>}
        <div><label htmlFor="email" className="label">Email</label><input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="pw" className="label">Mot de passe</label><input id="pw" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        <p className="text-center text-sm text-muted">Pas encore de compte ? <Link to="/inscription" className="text-cyan-300 underline light:text-cyan-700">Créer un compte</Link></p>
        <p className="text-center text-xs text-muted">Le compte est facultatif : le mode visiteur permet de tout découvrir.</p>
      </form>
    </AuthCard>
  )
}

export function Register() {
  useDocumentTitle('Inscription')
  const { setUser, notify } = useAppStore()
  const navigate = useNavigate()
  const [f, setF] = useState({ email: '', username: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const issues = passwordIssues(f.password)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (issues.length) { setError(`Mot de passe : ${issues.join(', ')}.`); return }
    if (f.password !== f.confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    if (!/^[A-Za-z0-9_\-.]{3,40}$/.test(f.username)) { setError('Pseudo : 3 à 40 caractères (lettres, chiffres, _ - .).'); return }
    setBusy(true); setError('')
    try {
      const u = await api.register(f.email.trim(), f.username.trim(), f.password)
      setUser(u)
      notify('Compte créé ! Votre progression de visiteur a été rattachée.', 'success')
      navigate('/passeport')
    } catch (err) { setError((err as Error).message) } finally { setBusy(false) }
  }
  return (
    <AuthCard title="Créer un compte">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-500/10 p-3 text-sm">{error}</p>}
        <div><label htmlFor="r-email" className="label">Email</label><input id="r-email" type="email" required autoComplete="email" className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label htmlFor="r-user" className="label">Pseudo</label><input id="r-user" required autoComplete="username" maxLength={40} className="input" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></div>
        <div>
          <label htmlFor="r-pw" className="label">Mot de passe</label>
          <input id="r-pw" type="password" required autoComplete="new-password" className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} aria-describedby="pw-help" />
          <p id="pw-help" className={`mt-1 text-xs ${issues.length && f.password ? 'text-amber-300' : 'text-muted'}`}>{issues.length ? `Il manque : ${issues.join(', ')}` : '✓ Mot de passe robuste'}</p>
        </div>
        <div><label htmlFor="r-pw2" className="label">Confirmation</label><input id="r-pw2" type="password" required autoComplete="new-password" className="input" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></div>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'}</button>
        <p className="text-center text-sm text-muted">Déjà inscrit ? <Link to="/connexion" className="text-cyan-300 underline light:text-cyan-700">Se connecter</Link></p>
      </form>
    </AuthCard>
  )
}

export function ChangePassword() {
  useDocumentTitle('Changer le mot de passe')
  const { user, setUser, notify } = useAppStore()
  const navigate = useNavigate()
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  if (!user) return <AuthCard title="Changer le mot de passe"><p>Veuillez d'abord <Link to="/connexion" className="underline">vous connecter</Link>.</p></AuthCard>
  async function submit(e: FormEvent) {
    e.preventDefault()
    const issues = passwordIssues(pw)
    if (issues.length) { setError(`Il manque : ${issues.join(', ')}.`); return }
    try {
      const u = await api.changePassword(cur, pw)
      setUser(u)
      notify('Mot de passe modifié.', 'success')
      navigate(u.role === 'user' ? '/passeport' : '/admin')
    } catch (err) { setError((err as Error).message) }
  }
  return (
    <AuthCard title="Changer le mot de passe">
      {user.must_change_password && <p className="mb-4 rounded-lg border border-amber-300/60 bg-amber-300/10 p-3 text-sm">Vous utilisez un mot de passe temporaire : choisissez-en un nouveau pour accéder à l'administration.</p>}
      <form onSubmit={submit} className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-500/10 p-3 text-sm">{error}</p>}
        <div><label htmlFor="c-cur" className="label">Mot de passe actuel</label><input id="c-cur" type="password" autoComplete="current-password" className="input" value={cur} onChange={(e) => setCur(e.target.value)} required /></div>
        <div><label htmlFor="c-new" className="label">Nouveau mot de passe</label><input id="c-new" type="password" autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
        <button className="btn btn-primary w-full">Enregistrer</button>
      </form>
    </AuthCard>
  )
}

function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="panel p-6">
        <h1 className="mb-5 font-display text-2xl font-bold"><span className="text-gradient">{title}</span></h1>
        {children}
      </div>
    </div>
  )
}

export function AssistantPage() {
  useDocumentTitle('AURA, le guide du musée')
  return (
    <div className="pb-10">
      <PageHeader kicker="Guide intelligent" title="AURA – Assistant Universel des Réussites de l'Humanité">
        AURA répond en priorité à partir de la base de données du musée. Le mode actif (base locale ou modèle d'IA connecté côté serveur) est toujours affiché.
      </PageHeader>
      <div className="mx-auto h-[65vh] max-w-3xl px-4 sm:px-6"><Chat /></div>
    </div>
  )
}

/** Visite guidée : parcours thématiques enchaînant les salles. */
const TOURS = [
  { id: 'decouverte', name: 'Parcours Découverte', duration: '20 min', desc: 'Toutes les salles, dans l\'ordre de la ville.', rooms: ['technologies-ia', 'medecine-sante', 'environnement-climat', 'transports-mobilite', 'espace-sciences', 'reussites-humaines'] },
  { id: 'planete', name: 'Parcours Planète', duration: '15 min', desc: 'Énergie, climat et mobilité durable.', rooms: ['environnement-climat', 'transports-mobilite', 'reussites-humaines'] },
  { id: 'cosmos', name: 'Parcours Science & Cosmos', duration: '15 min', desc: 'Du génome aux trous noirs.', rooms: ['medecine-sante', 'espace-sciences', 'technologies-ia'] },
]

export function GuidedTour() {
  useDocumentTitle('Visite guidée')
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const [tour, setTour] = useState(TOURS[0])
  const [step, setStep] = useState(0)
  const room = rooms?.find((r) => r.slug === tour.rooms[step])
  return (
    <div className="pb-16">
      <PageHeader kicker="Visite guidée virtuelle" title="Choisissez votre parcours">Laissez-vous guider de salle en salle. Vous pouvez quitter le parcours à tout moment.</PageHeader>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Parcours">
          {TOURS.map((t) => (
            <button key={t.id} role="radio" aria-checked={tour.id === t.id} onClick={() => { setTour(t); setStep(0) }}
              className={`panel p-4 text-left ${tour.id === t.id ? 'border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.25)]' : ''}`}>
              <p className="flex items-center gap-2 font-bold"><Map className="h-4 w-4 text-cyan-300" />{t.name}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted"><Clock className="h-3 w-3" />{t.duration} · {t.rooms.length} salles</p>
              <p className="mt-2 text-sm text-muted">{t.desc}</p>
            </button>
          ))}
        </div>
        <ol className="my-8 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin" aria-label="Étapes du parcours">
          {tour.rooms.map((slug, i) => {
            const r = rooms?.find((x) => x.slug === slug)
            return (
              <li key={slug} className="flex items-center gap-2">
                <button onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${i === step ? 'text-white' : 'text-muted'}`}
                  style={{ borderColor: r?.color ?? '#475569', background: i === step ? r?.color : 'transparent' }} aria-label={`Étape ${i + 1} : ${r?.name ?? slug}`}>{i + 1}</button>
                {i < tour.rooms.length - 1 && <span className="h-0.5 w-8 bg-[var(--panel-border)]" aria-hidden />}
              </li>
            )
          })}
        </ol>
        {room && (
          <div className="panel p-6" style={{ borderColor: `${room.color}88` }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: room.color }}>Étape {step + 1} / {tour.rooms.length}</p>
            <h2 className="mt-1 font-display text-2xl font-bold">{room.name}</h2>
            <p className="mt-1 italic text-muted">{room.tagline}</p>
            <p className="mt-3">{room.description}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to={`/salles/${room.slug}`} className="btn btn-primary"><Building2 className="h-4 w-4" />Entrer dans la salle</Link>
              <button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Étape précédente</button>
              {step < tour.rooms.length - 1
                ? <button className="btn btn-ghost" onClick={() => setStep(step + 1)}>Étape suivante</button>
                : <Link to="/quiz" className="btn btn-ghost">Terminer par un quiz</Link>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function NotFound() {
  useDocumentTitle('Page introuvable')
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <p className="font-display text-6xl font-black text-gradient">404</p>
      <p className="mt-3 text-muted">Cette salle n'existe pas… encore. Peut-être en 2050 ?</p>
      <div className="mt-6 flex justify-center gap-3"><Link to="/" className="btn btn-primary">Accueil</Link><Link to="/musee" className="btn btn-ghost">Ville 3D</Link></div>
    </div>
  )
}
