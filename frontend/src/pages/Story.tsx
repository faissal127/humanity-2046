import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useDocumentTitle } from '../hooks'
import { PageHeader } from '../components/ui'

const CHAPTERS = [
  { year: '2026', title: 'La rencontre', text: 'Un visiteur découvre une intelligence artificielle étrange capable d\'ouvrir une fenêtre sur l\'avenir. Curieux, il accepte le voyage.' },
  { year: '2046', title: 'Le voyage', text: 'Il découvre un monde transformé : énergies propres, médecine personnalisée, éducation pour tous… mais aussi les efforts immenses qu\'il a fallu fournir.' },
  { year: '2026', title: 'Le retour', text: 'Revenu à son époque, il décide de bâtir un musée pour raconter les réussites passées et inspirer celles à venir.' },
  { year: 'Aujourd\'hui', title: 'Le musée', text: 'HUMANITY 2046 rassemble les grandes réalisations documentées de 2006 à 2026, et des projections imaginées de 2027 à 2046, toujours clairement signalées.' },
]

export default function Story() {
  useDocumentTitle('Notre histoire')
  return (
    <div className="pb-16">
      <PageHeader kicker="Notre histoire" title="Un voyage de quarante ans">
        HUMANITY 2046 est né d'une conviction : raconter les réussites de l'humanité donne envie d'en écrire de nouvelles.
      </PageHeader>
      <ol className="relative mx-auto max-w-3xl space-y-8 border-l border-cyan-400/30 px-4 sm:px-6">
        {CHAPTERS.map((c, i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="ml-6">
            <span className="absolute -left-[7px] mt-2 h-3.5 w-3.5 rounded-full bg-cyan-400 shadow-[0_0_12px_#22d3ee]" aria-hidden />
            <p className="font-mono text-sm text-cyan-300 light:text-cyan-700">{c.year}</p>
            <h2 className="font-display text-xl font-bold">{c.title}</h2>
            <p className="mt-1 text-muted">{c.text}</p>
          </motion.li>
        ))}
      </ol>
      <section className="panel mx-auto mt-12 max-w-3xl p-6">
        <h2 className="font-display text-lg font-bold">Notre engagement éditorial</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li><strong className="text-[var(--text)]">2006-2026</strong> : réalisations historiques réelles, accompagnées de références publiques.</li>
          <li><strong className="text-[var(--text)]">2027-2046</strong> : inventions imaginées par le musée, toujours marquées « Fiction », sans fausses sources.</li>
          <li>AURA, notre guide, indique toujours s'il fonctionne avec la base de connaissances locale ou un modèle d'IA connecté.</li>
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/musee" className="btn btn-primary">Entrer dans le musée</Link>
          <Link to="/frise" className="btn btn-ghost">Voir la frise</Link>
        </div>
      </section>
    </div>
  )
}
