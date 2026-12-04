import type { Exhibition } from '../services/types'
import { useMuseumStore, viewForBuilding } from './museumStore'

const SCALE = 1.4 // unités 3D -> px

/** Mini-carte interactive : position de la caméra et accès direct aux salles. */
export function Minimap({ exhibitions }: { exhibitions: Exhibition[] }) {
  const { camera, selected, select, fly } = useMuseumStore()
  const size = 150
  const c = size / 2
  const toPx = (v: number) => c + v / SCALE
  return (
    <div className="panel p-2" style={{ background: 'rgba(5,8,22,0.75)' }}>
      <p className="mb-1 px-1 text-[10px] font-bold uppercase tracking-widest text-cyan-300">Mini-carte</p>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="group" aria-label="Mini-carte du musée">
        <circle cx={c} cy={c} r={c - 2} fill="#0b2a1a" stroke="#22d3ee" strokeOpacity=".3" />
        <circle cx={c} cy={c} r={49 / SCALE} fill="none" stroke="#475569" strokeWidth={6 / SCALE * 1.5} />
        <circle cx={c} cy={c} r={18 / SCALE} fill="#cbd5e1" opacity=".5" />
        {exhibitions.map((e) => (
          <g key={e.slug}>
            <line x1={c} y1={c} x2={toPx(e.position_x)} y2={toPx(e.position_z)} stroke="#e2e8f0" strokeOpacity=".25" strokeWidth="2" />
            <circle
              cx={toPx(e.position_x)} cy={toPx(e.position_z)} r={selected === e.slug ? 8 : 6}
              fill={e.color} stroke="white" strokeWidth={selected === e.slug ? 2 : 0} className="cursor-pointer"
              tabIndex={0} role="button" aria-label={`Aller à la salle ${e.name}`}
              onClick={() => { select(e.slug); fly(viewForBuilding(e.position_x, e.position_z)) }}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { select(e.slug); fly(viewForBuilding(e.position_x, e.position_z)) } }}
            >
              <title>{e.name}</title>
            </circle>
          </g>
        ))}
        <g transform={`translate(${toPx(camera.x)} ${toPx(camera.z)}) rotate(${(-camera.angle * 180) / Math.PI + 180})`}>
          <path d="M0 -7 L5 5 L0 2 L-5 5 Z" fill="#fde047" stroke="#000" strokeWidth=".5" />
        </g>
      </svg>
    </div>
  )
}
