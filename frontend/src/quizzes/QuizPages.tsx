import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, Clock, Medal, Trophy, XCircle } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle } from '../hooks'
import { useAppStore } from '../store/useAppStore'
import { ErrorBox, Loader, PageHeader } from '../components/ui'
import type { QuizPublic, QuizResult } from '../services/types'

const DIFF: Record<string, string> = { facile: 'text-emerald-300', moyen: 'text-amber-300', difficile: 'text-rose-300' }

export function QuizList() {
  useDocumentTitle('Quiz')
  const { data, error, loading, reload } = useAsync(() => api.quizzes(), [])
  const { data: board } = useAsync(() => api.leaderboard(), [])
  const [level, setLevel] = useState('')
  const list = data?.filter((q) => !level || q.difficulty === level)
  return (
    <div className="pb-16">
      <PageHeader kicker="Jeux éducatifs" title="Quiz & badges">Répondez aux questions, découvrez les explications et débloquez les badges de votre passeport temporel.</PageHeader>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Niveau de difficulté">
            {[['', 'Tous niveaux'], ['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']].map(([k, l]) => (
              <button key={k} onClick={() => setLevel(k)} aria-pressed={level === k} className={`rounded-full border px-3 py-1 text-sm ${level === k ? 'border-cyan-400 bg-cyan-400/15' : 'border-[var(--panel-border)]'}`}>{l}</button>
            ))}
          </div>
          {loading && <Loader />}
          {error && <ErrorBox message={error} onRetry={reload} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {list?.map((q) => (
              <Link key={q.slug} to={`/quiz/${q.slug}`} className="panel p-5 transition hover:-translate-y-1">
                <p className={`text-xs font-bold uppercase tracking-wider ${DIFF[q.difficulty]}`}>{q.difficulty}</p>
                <h2 className="mt-1 text-lg font-bold">{q.title}</h2>
                <p className="mt-1 text-sm text-muted">{q.description}</p>
                <p className="mt-3 flex items-center gap-3 text-xs text-muted">
                  <span>{q.question_count} questions</span>
                  {q.time_limit_seconds && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{Math.round(q.time_limit_seconds / 60 * 10) / 10} min</span>}
                </p>
              </Link>
            ))}
          </div>
        </div>
        <aside className="panel h-fit p-5" aria-labelledby="board-title">
          <h2 id="board-title" className="flex items-center gap-2 font-display font-bold"><Trophy className="h-5 w-5 text-amber-300" />Classement</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {board?.length ? board.slice(0, 10).map((s, i) => (
              <li key={i} className="flex items-center justify-between gap-2">
                <span className="truncate"><span className="mr-2 font-mono text-muted">{i + 1}.</span>{s.display_name}</span>
                <span className="shrink-0 text-xs text-muted">{s.quiz_title} · <strong className="text-[var(--text)]">{s.percent}%</strong></span>
              </li>
            )) : <li className="text-muted">Soyez le premier à jouer !</li>}
          </ol>
        </aside>
      </div>
    </div>
  )
}

export function QuizPlay() {
  const { slug } = useParams()
  const { data: quiz, error, loading, reload } = useAsync(() => api.quiz(slug!), [slug])
  useDocumentTitle(quiz?.title ?? 'Quiz')
  if (loading) return <Loader />
  if (error || !quiz) return <ErrorBox message={error ?? 'Quiz introuvable'} onRetry={reload} />
  return <QuizRunner key={quiz.slug} quiz={quiz} />
}

function QuizRunner({ quiz }: { quiz: QuizPublic }) {
  const { user, notify } = useAppStore()
  const [started, setStarted] = useState(false)
  const [useTimer, setUseTimer] = useState(!!quiz.time_limit_seconds)
  const [name, setName] = useState('')
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<QuizResult | null>(null)
  const [remaining, setRemaining] = useState(quiz.time_limit_seconds ?? 0)
  const [submitting, setSubmitting] = useState(false)
  const startTime = useRef(0)
  const submitted = useRef(false)

  async function submit() {
    if (submitted.current) return
    submitted.current = true
    setSubmitting(true)
    try {
      const r = await api.submitQuiz(quiz.slug, answers, Math.round((Date.now() - startTime.current) / 1000), name)
      setResult(r)
      r.new_badges.forEach((b) => notify(`🏅 Badge débloqué : ${b.name} !`, 'badge'))
    } catch (e) {
      submitted.current = false
      notify((e as Error).message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  // Chronomètre facultatif
  useEffect(() => {
    if (!started || !useTimer || result || !quiz.time_limit_seconds) return
    if (remaining <= 0) { notify('Temps écoulé ! Vos réponses sont envoyées.', 'info'); submit(); return }
    const t = setTimeout(() => setRemaining((r) => r - 1), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, useTimer, remaining, result])

  if (!started) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="panel p-6">
          <p className={`text-xs font-bold uppercase ${DIFF[quiz.difficulty]}`}>{quiz.difficulty}</p>
          <h1 className="mt-1 font-display text-2xl font-bold">{quiz.title}</h1>
          <p className="mt-2 text-muted">{quiz.description}</p>
          <p className="mt-2 text-sm">{quiz.questions.length} questions</p>
          {!user && (
            <div className="mt-4">
              <label htmlFor="pseudo" className="label">Pseudo pour le classement (facultatif)</label>
              <input id="pseudo" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Visiteur anonyme" />
            </div>
          )}
          {quiz.time_limit_seconds && (
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={useTimer} onChange={(e) => setUseTimer(e.target.checked)} className="h-4 w-4 accent-cyan-400" />
              Activer le chronomètre ({quiz.time_limit_seconds} secondes)
            </label>
          )}
          <button className="btn btn-primary mt-6 w-full" autoFocus onClick={() => { setStarted(true); startTime.current = Date.now() }}>Commencer</button>
        </div>
      </div>
    )
  }

  if (result) {
    const great = result.percent >= 80
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="panel p-6 text-center">
          <Medal className={`mx-auto h-12 w-12 ${great ? 'text-amber-300' : 'text-cyan-300'}`} aria-hidden />
          <h1 className="mt-2 font-display text-3xl font-bold">{result.score} / {result.total}</h1>
          <p className="text-lg">{result.percent}% · {great ? 'Excellent !' : result.percent >= 50 ? 'Bien joué !' : 'Continuez à explorer le musée !'}</p>
          {result.new_badges.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {result.new_badges.map((b) => <span key={b.code} className="rounded-full border border-amber-300 bg-amber-300/15 px-3 py-1 text-sm">🏅 {b.name}</span>)}
            </div>
          )}
        </motion.div>
        <ol className="mt-6 space-y-3">
          {result.results.map((r, i) => (
            <li key={r.question_id} className={`panel p-4 ${r.is_correct ? 'border-emerald-400/50' : 'border-rose-400/50'}`}>
              <p className="flex items-start gap-2 font-semibold">
                {r.is_correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-label="Bonne réponse" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-label="Mauvaise réponse" />}
                {i + 1}. {r.question}
              </p>
              {!r.is_correct && <p className="ml-7 mt-1 text-sm">Bonne réponse : <strong>{r.correct_answer}</strong></p>}
              <p className="ml-7 mt-1 text-sm text-muted">{r.explanation}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/quiz" className="btn btn-ghost">Autres quiz</Link>
          <Link to="/passeport" className="btn btn-primary">Voir mon passeport</Link>
        </div>
      </div>
    )
  }

  const q = quiz.questions[idx]
  const last = idx === quiz.questions.length - 1
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <span>Question {idx + 1} / {quiz.questions.length}</span>
        {useTimer && quiz.time_limit_seconds && (
          <span className={`flex items-center gap-1 font-mono ${remaining <= 10 ? 'text-rose-400' : ''}`} aria-live="polite"><Clock className="h-4 w-4" />{remaining}s</span>
        )}
      </div>
      <div className="mb-6 h-1.5 rounded bg-white/10"><div className="h-1.5 rounded bg-cyan-400 transition-all" style={{ width: `${((idx + 1) / quiz.questions.length) * 100}%` }} /></div>
      <motion.fieldset key={q.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="panel p-6">
        <legend className="sr-only">Question {idx + 1}</legend>
        <h1 className="text-xl font-bold">{q.text}</h1>
        <div className="mt-5 space-y-2">
          {q.answers.map((a) => (
            <label key={a.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${answers[q.id] === a.id ? 'border-cyan-400 bg-cyan-400/10' : 'border-[var(--panel-border)] hover:bg-white/5'}`}>
              <input type="radio" name={`q-${q.id}`} value={a.id} className="h-4 w-4 accent-cyan-400" checked={answers[q.id] === a.id} onChange={() => setAnswers({ ...answers, [q.id]: a.id })} />
              {a.text}
            </label>
          ))}
        </div>
      </motion.fieldset>
      <div className="mt-5 flex justify-between">
        <button className="btn btn-ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Précédent</button>
        {last
          ? <button className="btn btn-primary" disabled={submitting || Object.keys(answers).length === 0} onClick={submit}>{submitting ? 'Envoi…' : 'Valider mes réponses'}</button>
          : <button className="btn btn-primary" disabled={answers[q.id] === undefined} onClick={() => setIdx(idx + 1)}>Suivant</button>}
      </div>
    </div>
  )
}
