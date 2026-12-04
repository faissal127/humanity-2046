import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bot, Building2, Menu, Moon, Sun, X } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { api } from '../services/api'
import { Chat } from '../assistant/Chat'

const NAV = [
  { to: '/musee', label: 'Ville 3D' },
  { to: '/salles', label: 'Salles' },
  { to: '/innovations', label: 'Catalogue' },
  { to: '/frise', label: 'Frise' },
  { to: '/visite', label: 'Visite guidée' },
  { to: '/quiz', label: 'Quiz' },
  { to: '/inventer-2050', label: '2050' },
  { to: '/passeport', label: 'Passeport' },
]

export function Layout() {
  const { theme, toggleTheme, user, setUser, setAuthChecked, notify } = useAppStore()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  // Pages plein écran (ville 3D, salles) : ni pied de page ni défilement
  const immersive = location.pathname === '/musee' || /^\/salles\/[^/]+$/.test(location.pathname)

  useEffect(() => { document.documentElement.classList.toggle('light', theme === 'day') }, [theme])
  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null)).finally(() => setAuthChecked(true))
  }, [setUser, setAuthChecked])
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [location.pathname])

  async function logout() {
    await api.logout().catch(() => undefined)
    setUser(null)
    notify('Vous êtes déconnecté.', 'info')
  }

  return (
    <div className="bg-aurora flex min-h-screen flex-col">
      <a href="#main" className="skip-link">Aller au contenu principal</a>
      <header className="sticky top-0 z-40 border-b border-[var(--panel-border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6" aria-label="Navigation principale">
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-wider" aria-label="HUMANITY 2046, retour à l'accueil">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="text-gradient">HUMANITY</span><span>2046</span>
          </Link>
          <ul className="ml-4 hidden items-center gap-1 xl:flex">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-cyan-400/15 text-cyan-200 light:text-cyan-800' : 'text-muted hover:text-[var(--text)]'}`}>{n.label}</NavLink>
              </li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggleTheme} className="btn btn-ghost px-2.5 py-2" aria-label={theme === 'night' ? 'Activer le mode jour' : 'Activer le mode nuit'}>
              {theme === 'night' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                {(user.role === 'admin' || user.role === 'editor') && <Link to="/admin" className="btn btn-ghost py-2 text-sm">Administration</Link>}
                <span className="text-sm text-muted">{user.username}</span>
                <button onClick={logout} className="btn btn-ghost py-2 text-sm">Déconnexion</button>
              </div>
            ) : (
              <Link to="/connexion" className="btn btn-ghost hidden py-2 text-sm sm:inline-flex">Connexion</Link>
            )}
            <button className="btn btn-ghost px-2.5 py-2 xl:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-menu" aria-label="Menu">
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>
        <AnimatePresence>
          {open && (
            <motion.ul id="mobile-menu" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
              className="overflow-hidden border-t border-[var(--panel-border)] px-4 xl:hidden">
              {NAV.map((n) => (
                <li key={n.to}><NavLink to={n.to} className="block py-3 text-base">{n.label}</NavLink></li>
              ))}
              {user ? (
                <>
                  {(user.role === 'admin' || user.role === 'editor') && <li><NavLink to="/admin" className="block py-3">Administration</NavLink></li>}
                  <li><button onClick={logout} className="block py-3">Déconnexion ({user.username})</button></li>
                </>
              ) : <li><NavLink to="/connexion" className="block py-3">Connexion</NavLink></li>}
            </motion.ul>
          )}
        </AnimatePresence>
      </header>
      <main id="main" className={immersive ? "flex-1 overflow-hidden" : "flex-1"}>
        <Outlet />
      </main>
      {!immersive && (
        <footer className="border-t border-[var(--panel-border)] py-8 text-center text-sm text-muted">
          <p className="font-display tracking-wider">HUMANITY 2046 · Musée numérique des réussites de l'Humanité</p>
          <p className="mt-1 italic">« Le futur appartient à ceux qui osent imaginer. »</p>
          <p className="mt-2 text-xs">2006-2026 : réalisations historiques documentées · 2027-2046 : projections fictives du musée</p>
          <p className="mt-2 flex justify-center gap-4 text-xs"><Link to="/histoire" className="hover:underline">Notre histoire</Link><Link to="/musee" className="inline-flex items-center gap-1 hover:underline"><Building2 className="h-3 w-3" />Retour à la ville 3D</Link></p>
        </footer>
      )}
      <AuraWidget />
      <Toasts />
    </div>
  )
}

function AuraWidget() {
  const { auraOpen, setAuraOpen } = useAppStore()
  const location = useLocation()
  if (location.pathname === '/aura' || location.pathname.startsWith('/admin')) return null
  return (
    <>
      <button onClick={() => setAuraOpen(!auraOpen)} aria-expanded={auraOpen} aria-label={auraOpen ? 'Fermer AURA' : 'Ouvrir AURA, le guide du musée'}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 px-4 py-3 font-semibold text-white shadow-[0_0_30px_rgba(34,211,238,0.5)]">
        {auraOpen ? <X className="h-5 w-5" /> : <Bot className="h-5 w-5" />}
        <span className="hidden sm:inline">AURA</span>
      </button>
      <AnimatePresence>
        {auraOpen && (
          <motion.section role="dialog" aria-label="Conversation avec AURA"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="panel fixed inset-x-2 bottom-20 z-40 flex h-[70vh] flex-col overflow-hidden sm:inset-x-auto sm:right-4 sm:h-[560px] sm:w-[400px]"
            style={{ background: 'var(--bg-soft)' }}>
            <div className="flex items-center justify-between border-b border-[var(--panel-border)] px-4 py-3">
              <div>
                <p className="font-display font-bold">AURA</p>
                <p className="text-xs text-muted">Assistant Universel des Réussites de l'Humanité</p>
              </div>
              <Link to="/aura" className="text-xs text-cyan-300 hover:underline" onClick={() => setAuraOpen(false)}>Plein écran</Link>
            </div>
            <div className="min-h-0 flex-1"><Chat compact onNavigate={() => setAuraOpen(false)} /></div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  )
}

function Toasts() {
  const { toasts, dismiss } = useAppStore()
  const tone = { info: 'border-cyan-400/50', success: 'border-emerald-400/60', error: 'border-red-400/60', badge: 'border-amber-300/70 shadow-[0_0_30px_rgba(251,191,36,0.35)]' }
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-2" aria-live="assertive">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button key={t.id} onClick={() => dismiss(t.id)} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className={`panel pointer-events-auto border-2 px-4 py-3 text-left text-sm ${tone[t.tone]}`} style={{ background: 'var(--bg-soft)' }}>
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
