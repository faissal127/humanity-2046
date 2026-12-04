import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Send, Trash2, User as UserIcon } from 'lucide-react'
import { api } from '../services/api'
import { useAppStore } from '../store/useAppStore'
import { useAsync } from '../hooks'

const WELCOME = "Bonjour, je suis AURA, l'Assistant Universel des Réussites de l'Humanité. Posez-moi une question sur une invention, une année, une salle, ou demandez-moi un parcours de visite."
const STARTERS = ['Quelles sont les salles ?', 'Explique-moi CRISPR', 'Que s\'est-il passé en 2015 ?', 'Propose-moi un parcours', 'Comment naviguer dans la ville 3D ?']

/** Rendu minimal et sûr : **gras** et retours à la ligne, sans injection HTML. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={line ? '' : 'h-2'}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>)}
        </p>
      ))}
    </>
  )
}

export function Chat({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { chat, pushChat, clearChat, notify } = useAppStore()
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const { data: status } = useAsync(() => api.assistantStatus(), [])

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [chat.length, busy])

  async function send(text: string) {
    const message = text.trim().slice(0, 500)
    if (!message || busy) return
    setInput('')
    pushChat({ role: 'user', content: message })
    setBusy(true)
    try {
      const r = await api.chat(message, useAppStore.getState().chat)
      pushChat({ role: 'assistant', content: r.reply, links: r.links, suggestions: r.suggestions, mode: r.mode })
    } catch (e) {
      notify((e as Error).message, 'error')
      pushChat({ role: 'assistant', content: "Je n'arrive pas à joindre le serveur du musée pour le moment." })
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (e: FormEvent) => { e.preventDefault(); send(input) }
  const last = chat[chat.length - 1]
  const suggestions = last?.role === 'assistant' && last.suggestions?.length ? last.suggestions : chat.length === 0 ? STARTERS : []

  return (
    <div className={`flex h-full flex-col ${compact ? '' : 'panel'}`}>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--panel-border)] px-4 py-2 text-xs">
        <span className="flex items-center gap-2 text-muted">
          <span className={`h-2 w-2 rounded-full ${status?.mode === 'claude' ? 'bg-violet-400' : 'bg-emerald-400'}`} aria-hidden />
          {status?.label ?? 'Connexion…'}
        </span>
        {chat.length > 0 && (
          <button onClick={clearChat} className="flex items-center gap-1 text-muted hover:text-white" aria-label="Effacer l'historique de conversation">
            <Trash2 className="h-3.5 w-3.5" /> Effacer
          </button>
        )}
      </div>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4 scrollbar-thin" aria-live="polite">
        <Bubble role="assistant" content={WELCOME} />
        {chat.map((m, i) => (
          <div key={i}>
            <Bubble role={m.role} content={m.content} />
            {m.links && m.links.length > 0 && (
              <div className="ml-10 mt-2 flex flex-wrap gap-2">
                {m.links.map((l) => (
                  <Link key={l.to + l.label} to={l.to} onClick={onNavigate}
                    className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-200 hover:bg-cyan-400/20 light:text-cyan-800">
                    {l.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <Bubble role="assistant" content="AURA réfléchit…" muted />}
      </div>
      {suggestions.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-2 scrollbar-thin">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-[var(--panel-border)] px-3 py-1 text-xs hover:bg-white/5">{s}</button>
          ))}
        </div>
      )}
      <form onSubmit={onSubmit} className="flex gap-2 border-t border-[var(--panel-border)] p-3">
        <label htmlFor={compact ? 'aura-input-compact' : 'aura-input'} className="sr-only">Votre question pour AURA</label>
        <input id={compact ? 'aura-input-compact' : 'aura-input'} className="input" value={input} maxLength={500}
          onChange={(e) => setInput(e.target.value)} placeholder="Posez votre question…" autoComplete="off" />
        <button className="btn btn-primary px-3" disabled={busy || !input.trim()} aria-label="Envoyer"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  )
}

function Bubble({ role, content, muted }: { role: 'user' | 'assistant'; content: string; muted?: boolean }) {
  const mine = role === 'user'
  return (
    <div className={`flex items-start gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
      <span className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${mine ? 'bg-blue-500/30' : 'bg-cyan-400/20'}`} aria-hidden>
        {mine ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4 text-cyan-300" />}
      </span>
      <div className={`max-w-[85%] space-y-1 rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${mine ? 'bg-blue-600 text-white' : 'border border-[var(--panel-border)] bg-white/5'} ${muted ? 'animate-pulse text-muted' : ''}`}>
        <span className="sr-only">{mine ? 'Vous : ' : 'AURA : '}</span>
        <RichText text={content} />
      </div>
    </div>
  )
}
