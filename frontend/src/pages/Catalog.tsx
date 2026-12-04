import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { api } from '../services/api'
import { useAsync, useDocumentTitle, useRecordVisit } from '../hooks'
import { Empty, ErrorBox, FictionBadge, Loader, PageHeader } from '../components/ui'
import { InnovationCard } from '../components/InnovationCard'
import { InnovationModal } from '../components/InnovationModal'
import { Illustration } from '../components/Illustration'
import type { Innovation } from '../services/types'

/** Catalogue : recherche globale et filtres par salle, catégorie, période et nature. */
const YEARS = Array.from({ length: 41 }, (_, k) => 2006 + k)

export default function Catalog() {
  useDocumentTitle('Catalogue des innovations')
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const exhibition = params.get('salle') ?? ''
  const category = params.get('categorie') ?? ''
  const kind = params.get('nature') ?? ''
  const yearFrom = Number(params.get('de') ?? 2006)
  const yearTo = Number(params.get('a') ?? 2046)
  const { data: rooms } = useAsync(() => api.exhibitions(), [])
  const { data: cats } = useAsync(() => api.categories(), [])
  const [open, setOpen] = useState<Innovation | null>(null)

  // Recherche avec léger délai de frappe
  const [debounced, setDebounced] = useState(q)
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(t) }, [q])

  const { data, error, loading, reload } = useAsync(
    () => api.innovations({ q: debounced, exhibition, category, kind, year_from: yearFrom, year_to: yearTo, limit: 200 }),
    [debounced, exhibition, category, kind, yearFrom, yearTo],
  )

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    setParams(next, { replace: true })
  }
  const visibleCats = cats?.filter((c) => !exhibition || rooms?.find((r) => r.slug === exhibition)?.id === c.exhibition_id)

  return (
    <div className="pb-16">
      <PageHeader kicker="Catalogue" title="Toutes les inventions et découvertes">
        Recherchez une innovation par nom, inventeur, année ou domaine.
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <form className="panel grid gap-3 p-4 md:grid-cols-7" onSubmit={(e) => e.preventDefault()} role="search">
          <div className="relative md:col-span-2">
            <label htmlFor="q" className="label">Recherche</label>
            <Search className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 text-muted" aria-hidden />
            <input id="q" className="input pl-9" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); set('q', e.target.value) }} placeholder="CRISPR, Mars, solaire…" />
          </div>
          <div>
            <label htmlFor="salle" className="label">Salle</label>
            <select id="salle" className="input" value={exhibition} onChange={(e) => { set('salle', e.target.value); set('categorie', '') }}>
              <option value="">Toutes</option>
              {rooms?.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="cat" className="label">Catégorie</label>
            <select id="cat" className="input" value={category} onChange={(e) => set('categorie', e.target.value)}>
              <option value="">Toutes</option>
              {visibleCats?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="nature" className="label">Nature</label>
            <select id="nature" className="input" value={kind} onChange={(e) => set('nature', e.target.value)}>
              <option value="">Tout</option>
              <option value="real">Historique (2006-2026)</option>
              <option value="fiction">Fiction (2027-2046)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 md:col-span-2">
            <div>
              <label htmlFor="de" className="label">De</label>
              <select id="de" className="input" value={yearFrom} onChange={(e) => set('de', e.target.value)}>
                {YEARS.filter((y) => y <= yearTo).map((y) => <option key={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="a" className="label">À</label>
              <select id="a" className="input" value={yearTo} onChange={(e) => set('a', e.target.value)}>
                {YEARS.filter((y) => y >= yearFrom).map((y) => <option key={y}>{y}</option>)}
              </select>
            </div>
          </div>
        </form>
        <p className="my-4 text-sm text-muted" aria-live="polite">{data ? `${data.total} résultat${data.total > 1 ? 's' : ''}` : ''}</p>
        {loading && !data && <Loader />}
        {error && <ErrorBox message={error} onRetry={reload} />}
        {data && data.items.length === 0 && <Empty>Aucune innovation ne correspond à ces critères.</Empty>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data?.items.map((i) => <InnovationCard key={i.slug} innovation={i} onOpen={setOpen} />)}
        </div>
      </div>
      <InnovationModal innovation={open} onClose={() => setOpen(null)} onNavigate={setOpen} />
    </div>
  )
}

/** Page dédiée d'une innovation (lien partageable). */
export function InnovationPage() {
  const { slug } = useParams()
  const { data, error, loading, reload } = useAsync(() => api.innovation(slug!), [slug])
  useDocumentTitle(data?.name ?? 'Innovation')
  useRecordVisit('innovation', data?.slug)
  if (loading) return <Loader />
  if (error || !data) return <ErrorBox message={error ?? 'Introuvable'} onRetry={reload} />
  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to={`/salles/${data.exhibition_slug}`} className="text-sm text-cyan-300 hover:underline light:text-cyan-700">← {data.exhibition_name}</Link>
      <div className="panel mt-4 overflow-hidden">
        <div className="h-64"><Illustration innovation={data} /></div>
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xl font-bold" style={{ color: data.exhibition_color }}>{data.year}</span>
            <FictionBadge fictional={data.is_fictional} />
            {data.category_name && <span className="text-sm text-muted">{data.category_name}</span>}
          </div>
          <h1 className="font-display text-3xl font-bold">{data.name}</h1>
          {data.is_fictional && <p className="rounded-lg border border-violet-400/40 bg-violet-500/10 p-3 text-sm">Projection imaginée par le musée : ce n'est pas un fait historique.</p>}
          <p className="text-lg">{data.summary}</p>
          <p className="text-muted">{data.description}</p>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[['Fonctionnement', data.how_it_works], ['Problème résolu', data.problem_solved], ['Impact', data.impact],
              [data.is_fictional ? 'Porteur (imaginaire)' : 'Inventeur / organisation', data.inventor]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-[var(--panel-border)] p-4"><dt className="text-xs font-bold uppercase tracking-wider text-cyan-300 light:text-cyan-700">{k}</dt><dd className="mt-1 text-sm">{v}</dd></div>
            ))}
          </dl>
          {data.sources.length > 0 && (
            <div><h2 className="text-sm font-bold uppercase text-muted">Sources</h2>
              <ul className="mt-1 list-disc pl-5 text-sm">{data.sources.map((s) => <li key={s.url}><a className="text-cyan-300 hover:underline light:text-cyan-700" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}</ul>
            </div>
          )}
          {data.related.length > 0 && (
            <div><h2 className="text-sm font-bold uppercase text-muted">Dans la même salle</h2>
              <div className="mt-2 flex flex-wrap gap-2">{data.related.map((r) => <Link key={r.slug} to={`/innovations/${r.slug}`} className="btn btn-ghost text-sm">{r.name} · {r.year}</Link>)}</div>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
