import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { api, ApiError, getVisitorToken, request } from '../services/api'
import { filterTimeline, periodStats } from '../pages/timelineUtils'
import { validateProposal } from '../pages/Invent2050'
import { passwordIssues } from '../pages/Misc'
import { FictionBadge } from '../components/ui'
import { InnovationCard } from '../components/InnovationCard'
import { slugify } from '../admin/InnovationsAdmin'
import { routes } from '../App'
import type { Innovation, TimelineYear } from '../services/types'

const inv = (over: Partial<Innovation> = {}): Innovation => ({
  id: 1, slug: 'crispr-cas9', name: 'CRISPR-Cas9', year: 2012, summary: 'Ciseaux génétiques', description: 'd', how_it_works: '',
  problem_solved: '', impact: '', inventor: '', is_fictional: false, sources: [], image_url: null, video_url: null, model_shape: 'helix',
  featured: false, exhibition_id: 2, exhibition_slug: 'medecine-sante', exhibition_name: 'Médecine & Santé', exhibition_color: '#f472b6',
  category_id: null, category_name: null, ...over,
})

function mockFetch(handler: (url: string, init?: RequestInit) => { status: number; body?: unknown }) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const { status, body } = handler(url, init)
    return new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('client API', () => {
  it('envoie les en-têtes CSRF et visiteur, et les cookies', async () => {
    const f = mockFetch(() => ({ status: 200, body: { ok: true } }))
    await request('/api/health')
    const [, init] = f.mock.calls[0]
    const headers = new Headers(init!.headers)
    expect(headers.get('X-Requested-With')).toBe('humanity2046')
    expect(headers.get('X-Visitor-Token')).toBe(getVisitorToken())
    expect(init!.credentials).toBe('include')
  })

  it('conserve le même jeton visiteur', () => {
    expect(getVisitorToken()).toBe(getVisitorToken())
    expect(getVisitorToken()).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('transforme les erreurs du serveur en ApiError lisibles', async () => {
    mockFetch(() => ({ status: 401, body: { detail: 'Identifiants invalides.' } }))
    await expect(api.login('a@b.co', 'x')).rejects.toEqual(expect.objectContaining({ status: 401, message: 'Identifiants invalides.' }))
  })

  it('signale un serveur injoignable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    await expect(api.stats()).rejects.toBeInstanceOf(ApiError)
  })
})

describe('frise chronologique', () => {
  const years: TimelineYear[] = [
    { year: 2012, is_fiction_period: false, items: [inv(), inv({ slug: 'higgs', exhibition_slug: 'espace-sciences', exhibition_name: 'Espace' })] },
    { year: 2039, is_fiction_period: true, items: [inv({ slug: 'lune', year: 2039, is_fictional: true, exhibition_slug: 'espace-sciences', exhibition_name: 'Espace' })] },
  ]
  it('filtre par domaine', () => {
    expect(filterTimeline(years, 'espace-sciences').flatMap((y) => y.items).map((i) => i.slug)).toEqual(['higgs', 'lune'])
  })
  it('compare les périodes', () => {
    expect(periodStats(years, 2006, 2026).total).toBe(2)
    expect(periodStats(years, 2027, 2046).fictional).toBe(1)
  })
})

describe('validation des formulaires', () => {
  it('valide une proposition 2050', () => {
    const ok = { name: 'Mon idée', domain: 'medecine-sante', problem: 'Un vrai problème', solution: 'Une vraie solution', impact: 'Un vrai impact' }
    expect(validateProposal(ok, null)).toEqual({})
    expect(Object.keys(validateProposal({ ...ok, name: 'x', domain: 'pirate' }, null))).toEqual(['name', 'domain'])
    const svg = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })
    expect(validateProposal(ok, svg).image).toBeDefined()
  })
  it('vérifie la robustesse du mot de passe', () => {
    expect(passwordIssues('faible')).toHaveLength(3)
    expect(passwordIssues('Robuste2046x')).toEqual([])
  })
  it('génère des slugs propres', () => {
    expect(slugify('Énergie solaire à 100 % !')).toBe('energie-solaire-a-100')
  })
})

describe('composants', () => {
  it('distingue historique et fiction', () => {
    const { rerender } = render(<FictionBadge fictional={false} />)
    expect(screen.getByText('Historique')).toBeInTheDocument()
    rerender(<FictionBadge fictional />)
    expect(screen.getByText(/Fiction 2027-2046/)).toBeInTheDocument()
  })
  it('ouvre la fiche au clic sur une carte', () => {
    const onOpen = vi.fn()
    render(<InnovationCard innovation={inv()} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button', { name: /Ouvrir la fiche : CRISPR-Cas9/ }))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ slug: 'crispr-cas9' }))
  })
})

describe('navigation', () => {
  const renderAt = (path: string) => {
    mockFetch((url) => (url.includes('/auth/me') ? { status: 401, body: { detail: 'Authentification requise.' } } : { status: 200, body: [] }))
    return render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
  }
  it('affiche la page Notre histoire', async () => {
    renderAt('/histoire')
    expect(await screen.findByRole('heading', { name: 'Un voyage de quarante ans' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
  })
  it('affiche une page 404 pour une route inconnue', async () => {
    renderAt('/salle-secrete')
    expect(await screen.findByText('404')).toBeInTheDocument()
  })
  it("redirige l'administration vers la connexion pour un anonyme", async () => {
    renderAt('/admin')
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })
})
