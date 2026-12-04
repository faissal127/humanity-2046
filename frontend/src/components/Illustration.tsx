import type { ReactNode } from 'react'
import type { Innovation } from '../services/types'

/**
 * Illustration vectorielle générée localement pour chaque innovation
 * (aucune image externe nécessaire). Si une image a été téléversée, elle est utilisée.
 */
const SHAPES: Record<string, (c: string) => ReactNode> = {
  crystal: (c) => <polygon points="100,22 150,80 100,138 50,80" fill="none" stroke={c} strokeWidth="3" />,
  sphere: (c) => (<><circle cx="100" cy="80" r="46" fill="none" stroke={c} strokeWidth="3" /><ellipse cx="100" cy="80" rx="46" ry="14" fill="none" stroke={c} strokeOpacity=".6" strokeWidth="2" /></>),
  torus: (c) => (<><ellipse cx="100" cy="80" rx="58" ry="26" fill="none" stroke={c} strokeWidth="3" /><ellipse cx="100" cy="80" rx="26" ry="10" fill="none" stroke={c} strokeOpacity=".6" strokeWidth="2" /></>),
  helix: (c) => (<><path d="M70 20 C130 50, 70 80, 130 110 S 70 150, 130 150" fill="none" stroke={c} strokeWidth="3" /><path d="M130 20 C70 50, 130 80, 70 110 S 130 150, 70 150" fill="none" stroke={c} strokeOpacity=".6" strokeWidth="3" /></>),
  cube: (c) => (<><polygon points="100,30 145,55 145,105 100,130 55,105 55,55" fill="none" stroke={c} strokeWidth="3" /><path d="M55 55 L100 80 L145 55 M100 80 L100 130" stroke={c} strokeOpacity=".6" strokeWidth="2" fill="none" /></>),
  ring: (c) => (<><circle cx="100" cy="80" r="50" fill="none" stroke={c} strokeWidth="3" /><circle cx="100" cy="80" r="32" fill="none" stroke={c} strokeOpacity=".5" strokeWidth="2" strokeDasharray="6 6" /></>),
  rocket: (c) => (<><path d="M100 22 C125 50, 125 95, 112 120 L88 120 C75 95, 75 50, 100 22 Z" fill="none" stroke={c} strokeWidth="3" /><path d="M88 120 L76 140 M112 120 L124 140" stroke={c} strokeWidth="3" /><circle cx="100" cy="68" r="9" fill="none" stroke={c} strokeWidth="2" /></>),
  leaf: (c) => (<><path d="M60 125 C60 60, 110 30, 150 30 C150 80, 120 125, 60 125 Z" fill="none" stroke={c} strokeWidth="3" /><path d="M60 125 L130 50" stroke={c} strokeOpacity=".6" strokeWidth="2" /></>),
}

export function Illustration({ innovation, className = '' }: { innovation: Pick<Innovation, 'name' | 'image_url' | 'model_shape' | 'exhibition_color' | 'year' | 'is_fictional'>; className?: string }) {
  if (innovation.image_url) {
    return <img src={innovation.image_url} alt={`Illustration : ${innovation.name}`} loading="lazy" className={`h-full w-full object-cover ${className}`} />
  }
  const c = innovation.exhibition_color
  const shape = SHAPES[innovation.model_shape] ?? SHAPES.crystal
  const id = `g-${innovation.name.length}-${innovation.year}`
  return (
    <svg viewBox="0 0 200 160" role="img" aria-label={`Illustration symbolique : ${innovation.name}`} className={`h-full w-full ${className}`}>
      <defs>
        <radialGradient id={id} cx="50%" cy="45%" r="70%">
          <stop offset="0" stopColor={c} stopOpacity=".35" />
          <stop offset="1" stopColor="#050816" stopOpacity="1" />
        </radialGradient>
        <pattern id={`${id}-grid`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0 L0 0 0 16" fill="none" stroke={c} strokeOpacity=".12" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="200" height="160" fill={`url(#${id})`} />
      <rect width="200" height="160" fill={`url(#${id}-grid)`} />
      <g style={{ filter: `drop-shadow(0 0 6px ${c})` }}>{shape(c)}</g>
      <text x="12" y="150" fill={c} fontSize="14" fontFamily="monospace" opacity=".85">{innovation.year}</text>
      {innovation.is_fictional && <text x="188" y="150" textAnchor="end" fill="#c4b5fd" fontSize="10" fontFamily="monospace">FICTION</text>}
    </svg>
  )
}
