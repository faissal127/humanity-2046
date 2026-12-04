import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { BarChart3, Building2, ClipboardList, FolderTree, Lightbulb, ListChecks, ScrollText, Users } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { useDocumentTitle } from '../hooks'
import { Loader } from '../components/ui'
import { Dashboard } from './Dashboard'
import { InnovationsAdmin } from './InnovationsAdmin'
import { CategoriesAdmin, ExhibitionsAdmin } from './StructureAdmin'
import { QuizzesAdmin } from './QuizzesAdmin'
import { AuditAdmin, ProposalsAdmin, UsersAdmin } from './ModerationAdmin'

/**
 * Espace d'administration. Ce garde côté client n'améliore que l'ergonomie :
 * chaque appel est de toute façon contrôlé par le serveur (rôles + mot de passe temporaire).
 */
export default function AdminApp() {
  useDocumentTitle('Administration')
  const { user, authChecked } = useAppStore()
  if (!authChecked) return <Loader />
  if (!user) return <Navigate to="/connexion" replace />
  if (user.must_change_password) return <Navigate to="/mot-de-passe" replace />
  if (user.role === 'user') return <div className="mx-auto max-w-lg px-4 py-24 text-center"><h1 className="text-2xl font-bold">Accès refusé</h1><p className="mt-2 text-muted">Cet espace est réservé aux administrateurs et éditeurs.</p></div>
  const isAdmin = user.role === 'admin'
  const links = [
    { to: '', label: 'Statistiques', icon: BarChart3, end: true },
    { to: 'innovations', label: 'Innovations', icon: Lightbulb },
    { to: 'salles', label: 'Salles', icon: Building2 },
    { to: 'categories', label: 'Catégories', icon: FolderTree },
    { to: 'quiz', label: 'Quiz', icon: ListChecks },
    { to: 'propositions', label: 'Modération 2050', icon: ClipboardList },
    ...(isAdmin ? [{ to: 'utilisateurs', label: 'Utilisateurs', icon: Users }, { to: 'journal', label: "Journal d'audit", icon: ScrollText }] : []),
  ]
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row">
      <aside className="lg:w-56 lg:shrink-0">
        <p className="mb-3 font-display text-xs uppercase tracking-widest text-cyan-300">Administration · {user.role}</p>
        <nav aria-label="Menu d'administration" className="flex gap-1 overflow-x-auto lg:flex-col scrollbar-thin">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to ? `/admin/${to}` : '/admin'} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-cyan-400/15 text-cyan-200 light:text-cyan-800' : 'text-muted hover:bg-white/5'}`}>
              <Icon className="h-4 w-4" />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <section className="min-w-0 flex-1">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="innovations" element={<InnovationsAdmin />} />
          <Route path="salles" element={<ExhibitionsAdmin />} />
          <Route path="categories" element={<CategoriesAdmin />} />
          <Route path="quiz" element={<QuizzesAdmin />} />
          <Route path="propositions" element={<ProposalsAdmin />} />
          {isAdmin && <Route path="utilisateurs" element={<UsersAdmin currentId={user.id} />} />}
          {isAdmin && <Route path="journal" element={<AuditAdmin />} />}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </section>
    </div>
  )
}
