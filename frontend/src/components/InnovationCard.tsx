import type { Innovation } from '../services/types'
import { FictionBadge } from './ui'
import { Illustration } from './Illustration'

export function InnovationCard({ innovation, onOpen }: { innovation: Innovation; onOpen: (i: Innovation) => void }) {
  return (
    <article className="panel group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(34,211,238,0.15)]">
      <button onClick={() => onOpen(innovation)} className="text-left" aria-label={`Ouvrir la fiche : ${innovation.name}`}>
        <div className="aspect-[5/4] w-full overflow-hidden">
          <Illustration innovation={innovation} className="transition duration-500 group-hover:scale-105" />
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-bold" style={{ color: innovation.exhibition_color }}>{innovation.year}</span>
            <FictionBadge fictional={innovation.is_fictional} />
          </div>
          <h3 className="font-semibold leading-snug">{innovation.name}</h3>
          <p className="line-clamp-3 text-sm text-muted">{innovation.summary}</p>
          <p className="mt-auto pt-1 text-xs text-muted">{innovation.category_name ?? innovation.exhibition_name}</p>
        </div>
      </button>
    </article>
  )
}
