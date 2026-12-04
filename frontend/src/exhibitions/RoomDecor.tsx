import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Instance, Instances, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { BAY_SPACING, type GalleryLayout, type Vec3 } from './galleryLayout'
import type { RoomTheme } from './roomThemes'

/**
 * Décors et œuvres centrales des six salles.
 * Règles de performance : géométries simples, éléments répétés en instances,
 * animations dans useFrame sans état React, rien d'animé si prefers-reduced-motion.
 */
interface DecorProps { layout: GalleryLayout; theme: RoomTheme; color: string; animate: boolean; high: boolean }

/** Positions Z des séparations entre travées (là où l'on place colonnes, baies de calcul, arbres…). */
function dividers(layout: GalleryLayout): number[] {
  const rows = Math.ceil(layout.bays.length / 2)
  const first = layout.length / 2 - 9
  return Array.from({ length: rows + 1 }, (_, k) => first - k * BAY_SPACING)
}

// ───────────────────────── Hologrammes des expositions ─────────────────────────
export function Hologram({ shape, color }: { shape: string; color: string }) {
  const geo = useMemo(() => {
    switch (shape) {
      case 'sphere': return new THREE.IcosahedronGeometry(0.6, 2)
      case 'torus': return new THREE.TorusGeometry(0.5, 0.17, 16, 48)
      case 'helix': return new THREE.TorusKnotGeometry(0.4, 0.12, 96, 12, 2, 5)
      case 'cube': return new THREE.BoxGeometry(0.8, 0.8, 0.8)
      case 'ring': return new THREE.TorusGeometry(0.55, 0.06, 12, 64)
      case 'rocket': return new THREE.ConeGeometry(0.35, 1.2, 16)
      case 'leaf': return new THREE.DodecahedronGeometry(0.55, 0)
      default: return new THREE.OctahedronGeometry(0.6, 0)
    }
  }, [shape])
  return (
    <group>
      <mesh geometry={geo}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} metalness={0.6} roughness={0.25} transparent opacity={0.92} toneMapped={false} />
      </mesh>
      <mesh geometry={geo} scale={1.18}>
        <meshBasicMaterial color={color} wireframe transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ───────────────────────── 1. Technologies & IA : data center ─────────────────────────
function NeuralCore({ color, animate }: { color: string; animate: boolean }) {
  const outer = useRef<THREE.Group>(null)
  const nodes = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (!animate) return
    if (outer.current) { outer.current.rotation.y += dt * 0.25; outer.current.rotation.x += dt * 0.1 }
    if (nodes.current) nodes.current.rotation.y -= dt * 0.6
  })
  return (
    <group position={[0, 3.4, 0]}>
      <mesh><sphereGeometry args={[0.7, 32, 32]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} /></mesh>
      <group ref={outer}>
        <mesh><icosahedronGeometry args={[2, 1]} /><meshBasicMaterial color={color} wireframe transparent opacity={0.55} toneMapped={false} /></mesh>
        <mesh><icosahedronGeometry args={[1.4, 0]} /><meshBasicMaterial color="#a78bfa" wireframe transparent opacity={0.5} toneMapped={false} /></mesh>
      </group>
      <group ref={nodes}>
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2
          return <mesh key={i} position={[Math.cos(a) * 2.7, Math.sin(a * 2) * 0.6, Math.sin(a) * 2.7]}><sphereGeometry args={[0.12, 12, 12]} /><meshBasicMaterial color="#e0f2fe" toneMapped={false} /></mesh>
        })}
      </group>
      <mesh position={[0, -3.35, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.4, 2.6, 64]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
    </group>
  )
}

function DataStreams({ layout, color, animate }: { layout: GalleryLayout; color: string; animate: boolean }) {
  const points = useRef<THREE.Points>(null)
  const count = 600
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1
      pos[i * 3] = side * (layout.width / 2 - 0.35 - Math.random() * 0.3)
      pos[i * 3 + 1] = Math.random() * layout.height
      pos[i * 3 + 2] = (Math.random() - 0.5) * layout.length
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [layout])
  useFrame((_, dt) => {
    if (!animate || !points.current) return
    const a = points.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < count; i++) {
      let y = a.getY(i) + dt * (1.2 + (i % 5) * 0.3)
      if (y > layout.height) y = 0
      a.setY(i, y)
    }
    a.needsUpdate = true
  })
  return <points ref={points} geometry={geo}><pointsMaterial color={color} size={0.06} transparent opacity={0.8} toneMapped={false} /></points>
}

function TechDecor({ layout, color, animate }: DecorProps) {
  const zs = dividers(layout)
  const x = layout.width / 2 - 0.55
  return (
    <group>
      <gridHelper args={[layout.width, 15, color, '#0e3a4f']} position={[0, 0.01, 0]} scale={[1, 1, layout.length / layout.width]} />
      <Instances limit={64}>
        <boxGeometry args={[0.9, 4.6, 1.8]} />
        <meshStandardMaterial color="#0b1222" metalness={0.8} roughness={0.35} />
        {zs.flatMap((z, i) => [<Instance key={`l${i}`} position={[-x, 2.3, z]} />, <Instance key={`r${i}`} position={[x, 2.3, z]} />])}
      </Instances>
      <Instances limit={256}>
        <boxGeometry args={[0.92, 0.05, 1.5]} />
        <meshBasicMaterial color={color} toneMapped={false} />
        {zs.flatMap((z, i) => [0.8, 1.6, 2.4, 3.2, 4.0].flatMap((y, j) => [
          <Instance key={`l${i}-${j}`} position={[-x + 0.01, y, z]} />, <Instance key={`r${i}-${j}`} position={[x - 0.01, y, z]} />,
        ]))}
      </Instances>
      <DataStreams layout={layout} color={color} animate={animate} />
      <group position={layout.centerpiece}><NeuralCore color={color} animate={animate} /></group>
    </group>
  )
}

// ───────────────────────── 2. Médecine & Santé : laboratoire du vivant ─────────────────────────
function DnaHelix({ color, animate }: { color: string; animate: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (animate && ref.current) ref.current.rotation.y += dt * 0.35 })
  const steps = 34
  const items = Array.from({ length: steps }, (_, i) => {
    const t = i / steps
    const a = t * Math.PI * 5
    const y = 0.6 + t * 5.4
    return { a, y }
  })
  return (
    <group ref={ref}>
      <Instances limit={steps * 2}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial roughness={0.2} metalness={0.1} />
        {items.flatMap(({ a, y }, i) => [
          <Instance key={`a${i}`} position={[Math.cos(a) * 1.1, y, Math.sin(a) * 1.1]} color={color} />,
          <Instance key={`b${i}`} position={[Math.cos(a + Math.PI) * 1.1, y, Math.sin(a + Math.PI) * 1.1]} color="#38bdf8" />,
        ])}
      </Instances>
      <Instances limit={steps}>
        <cylinderGeometry args={[0.035, 0.035, 2.2, 6]} />
        <meshStandardMaterial color="#cbd5e1" />
        {items.filter((_, i) => i % 2 === 0).map(({ a, y }, i) => <Instance key={i} position={[0, y, 0]} rotation={[0, -a, Math.PI / 2]} />)}
      </Instances>
    </group>
  )
}

function MedDecor({ layout, color, animate }: DecorProps) {
  const zs = dividers(layout)
  const x = layout.width / 2 - 0.06
  return (
    <group>
      {/* Panneaux lumineux muraux entre les baies */}
      <Instances limit={64}>
        <boxGeometry args={[0.05, 3.2, 1.2]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
        {zs.flatMap((z, i) => [<Instance key={`l${i}`} position={[-x, 2.6, z]} />, <Instance key={`r${i}`} position={[x, 2.6, z]} />])}
      </Instances>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.6, layout.length - 4]} /><meshStandardMaterial color={color} transparent opacity={0.18} /></mesh>
      <group position={layout.centerpiece}>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[2.1, 2.3, 0.5, 48]} /><meshStandardMaterial color="#ffffff" roughness={0.2} /></mesh>
        <mesh position={[0, 3.4, 0]}><cylinderGeometry args={[2, 2, 6.2, 48, 1, true]} /><meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0} side={THREE.DoubleSide} /></mesh>
        <DnaHelix color={color} animate={animate} />
      </group>
    </group>
  )
}

// ───────────────────────── 3. Environnement & Climat : serre bioclimatique ─────────────────────────
function WindTurbine({ animate }: { animate: boolean }) {
  const rotor = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (animate && rotor.current) rotor.current.rotation.z += dt * 1.1 })
  return (
    <group>
      <mesh position={[0, 3.2, 0]} castShadow><cylinderGeometry args={[0.14, 0.26, 6.4, 16]} /><meshStandardMaterial color="#f8fafc" roughness={0.4} /></mesh>
      <mesh position={[0, 6.45, 0.15]} castShadow><boxGeometry args={[0.45, 0.4, 1]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
      <group ref={rotor} position={[0, 6.45, 0.7]}>
        <mesh><sphereGeometry args={[0.2, 16, 16]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i / 3) * Math.PI * 2]}>
            <mesh position={[0, 1.3, 0]}><boxGeometry args={[0.2, 2.6, 0.05]} /><meshStandardMaterial color="#ffffff" /></mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function EcoDecor({ layout, color, animate }: DecorProps) {
  const zs = dividers(layout)
  const x = layout.width / 2 - 0.9
  return (
    <group>
      {/* Canal d'eau central */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.3, layout.length - 6]} /><meshStandardMaterial color="#38bdf8" metalness={0.6} roughness={0.08} transparent opacity={0.85} /></mesh>
      <Instances limit={8}>
        <boxGeometry args={[0.18, 0.12, layout.length - 6]} />
        <meshStandardMaterial color="#cbd5c0" />
        <Instance position={[-0.74, 0.06, 0]} /><Instance position={[0.74, 0.06, 0]} />
      </Instances>
      {/* Arbres le long des murs */}
      <Instances limit={64}>
        <cylinderGeometry args={[0.12, 0.18, 2.4, 8]} />
        <meshStandardMaterial color="#6b4423" />
        {zs.flatMap((z, i) => [<Instance key={`l${i}`} position={[-x, 1.2, z]} />, <Instance key={`r${i}`} position={[x, 1.2, z]} />])}
      </Instances>
      <Instances limit={64}>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color="#2f855a" flatShading roughness={0.8} />
        {zs.flatMap((z, i) => [<Instance key={`l${i}`} position={[-x, 3.1, z]} scale={0.9 + (i % 3) * 0.12} />, <Instance key={`r${i}`} position={[x, 3.1, z]} scale={1.05 - (i % 2) * 0.12} />])}
      </Instances>
      <group position={layout.centerpiece}>
        <mesh position={[0, 0.15, 0]} receiveShadow><cylinderGeometry args={[3, 3.2, 0.3, 48]} /><meshStandardMaterial color="#4d7c0f" roughness={0.9} /></mesh>
        <WindTurbine animate={animate} />
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2 + 0.3
          return (
            <group key={i} position={[Math.cos(a) * 2.3, 0.75, Math.sin(a) * 2.3]} rotation={[0, -a + Math.PI / 2, 0]}>
              <mesh rotation={[-0.6, 0, 0]}><boxGeometry args={[1.1, 0.04, 0.7]} /><meshStandardMaterial color="#1e3a8a" metalness={0.7} roughness={0.2} emissive={color} emissiveIntensity={0.05} /></mesh>
            </group>
          )
        })}
      </group>
    </group>
  )
}

// ───────────────────────── 4. Transports & Mobilité : hangar d'essais ─────────────────────────
function Monorail({ layout, color, animate }: { layout: GalleryLayout; color: string; animate: boolean }) {
  const pod = useRef<THREE.Group>(null)
  const y = layout.height - 1.6
  const half = layout.length / 2 - 3
  useFrame(({ clock }) => {
    if (!pod.current) return
    pod.current.position.z = animate ? Math.sin(clock.elapsedTime * 0.35) * half : half * 0.4
  })
  return (
    <group>
      <mesh position={[0, y + 0.55, 0]}><boxGeometry args={[0.35, 0.25, layout.length - 2]} /><meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} /></mesh>
      <group ref={pod} position={[0, y, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.45, 2.6, 8, 24]} /><meshStandardMaterial color="#f8fafc" metalness={0.6} roughness={0.15} /></mesh>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.47, 1.8, 4, 24]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={0.45} toneMapped={false} /></mesh>
      </group>
    </group>
  )
}

function Drone({ color, animate }: { color: string; animate: boolean }) {
  const body = useRef<THREE.Group>(null)
  const rotors = useRef<THREE.Group[]>([])
  useFrame(({ clock }, dt) => {
    if (!animate) return
    if (body.current) body.current.position.y = 2.6 + Math.sin(clock.elapsedTime * 1.3) * 0.18
    rotors.current.forEach((r) => { if (r) r.rotation.y += dt * 30 })
  })
  const arms: Vec3[] = [[1.3, 0, 1.3], [-1.3, 0, 1.3], [1.3, 0, -1.3], [-1.3, 0, -1.3]]
  return (
    <group ref={body} position={[0, 2.6, 0]}>
      <mesh><capsuleGeometry args={[0.45, 1.1, 8, 24]} /><meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.2} /></mesh>
      <mesh position={[0, 0.15, 0.45]}><sphereGeometry args={[0.32, 24, 24]} /><meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.05} /></mesh>
      {arms.map((p, i) => (
        <group key={i}>
          <mesh position={[p[0] / 2, 0.1, p[2] / 2]} rotation={[0, Math.atan2(p[0], p[2]), 0]}><boxGeometry args={[0.1, 0.08, 1.85]} /><meshStandardMaterial color="#64748b" /></mesh>
          <group position={[p[0], 0.25, p[2]]} ref={(el) => { if (el) rotors.current[i] = el }}>
            <mesh><boxGeometry args={[1.2, 0.02, 0.1]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
            <mesh rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[1.2, 0.02, 0.1]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
          </group>
          <mesh position={[p[0], 0.24, p[2]]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.6, 0.66, 32]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
        </group>
      ))}
    </group>
  )
}

function HangarDecor({ layout, color, animate }: DecorProps) {
  return (
    <group>
      {/* Marquage au sol de piste */}
      <Instances limit={4}>
        <planeGeometry args={[0.18, layout.length - 4]} />
        <meshBasicMaterial color="#facc15" />
        <Instance position={[-2.2, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} /><Instance position={[2.2, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </Instances>
      <Instances limit={64}>
        <planeGeometry args={[0.6, 1.4]} />
        <meshBasicMaterial color="#e2e8f0" />
        {Array.from({ length: Math.floor((layout.length - 6) / 4) }).map((_, i) => <Instance key={i} position={[0, 0.02, layout.length / 2 - 4 - i * 4]} rotation={[-Math.PI / 2, 0, 0]} />)}
      </Instances>
      <Monorail layout={layout} color={color} animate={animate} />
      <group position={layout.centerpiece}>
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.8, 48]} /><meshStandardMaterial color="#1e293b" /></mesh>
        <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.5, 2.75, 48]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
        <Drone color={color} animate={animate} />
      </group>
    </group>
  )
}

// ───────────────────────── 5. Espace & Sciences : observatoire ─────────────────────────
function Orrery({ color, animate }: { color: string; animate: boolean }) {
  const planets = useRef<THREE.Group[]>([])
  const orbits = [
    { r: 1.4, s: 0.9, size: 0.14, c: '#94a3b8' },
    { r: 2.0, s: 0.6, size: 0.22, c: '#38bdf8' },
    { r: 2.7, s: 0.42, size: 0.2, c: '#f97316' },
    { r: 3.5, s: 0.26, size: 0.38, c: '#fde68a', ring: true },
  ]
  useFrame((_, dt) => { if (animate) planets.current.forEach((p, i) => { if (p) p.rotation.y += dt * orbits[i].s }) })
  return (
    <group position={[0, 2.8, 0]}>
      <mesh><sphereGeometry args={[0.7, 32, 32]} /><meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={2.5} toneMapped={false} /></mesh>
      <pointLight intensity={30} distance={14} color="#fde68a" />
      {orbits.map((o, i) => (
        <group key={i}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[o.r - 0.01, o.r + 0.01, 96]} /><meshBasicMaterial color={color} transparent opacity={0.5} toneMapped={false} /></mesh>
          <group ref={(el) => { if (el) planets.current[i] = el }} rotation={[0, i * 1.7, 0]}>
            <mesh position={[o.r, 0, 0]}><sphereGeometry args={[o.size, 24, 24]} /><meshStandardMaterial color={o.c} roughness={0.7} /></mesh>
            {o.ring && <mesh position={[o.r, 0, 0]} rotation={[-1.2, 0, 0]}><ringGeometry args={[o.size * 1.4, o.size * 2.1, 48]} /><meshStandardMaterial color="#fcd34d" side={THREE.DoubleSide} transparent opacity={0.7} /></mesh>}
          </group>
        </group>
      ))}
    </group>
  )
}

function SpaceDecor({ layout, color, animate, high }: DecorProps) {
  return (
    <group>
      <Stars radius={90} depth={40} count={high ? 4000 : 1200} factor={4} fade speed={animate ? 0.5 : 0} />
      {/* Planète géante visible au-delà du portail */}
      <group position={[-14, 20, -layout.length / 2 - 40]}>
        <mesh><sphereGeometry args={[11, 48, 48]} /><meshStandardMaterial color="#7c3aed" emissive="#312e81" emissiveIntensity={0.5} roughness={0.9} /></mesh>
        <mesh rotation={[-1.1, 0.3, 0]}><ringGeometry args={[14, 20, 96]} /><meshBasicMaterial color="#c4b5fd" side={THREE.DoubleSide} transparent opacity={0.35} /></mesh>
      </group>
      <mesh position={[22, 26, -layout.length / 2 - 30]}><sphereGeometry args={[3, 32, 32]} /><meshStandardMaterial color="#e5e7eb" roughness={1} /></mesh>
      <group position={layout.centerpiece}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[1.2, 1.6, 0.4, 32]} /><meshStandardMaterial color="#1e1b4b" metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.06, 0.06, 2.4, 8]} /><meshStandardMaterial color="#a5b4fc" metalness={1} roughness={0.2} /></mesh>
        <Orrery color={color} animate={animate} />
      </group>
    </group>
  )
}

// ───────────────────────── 6. Réussites humaines & sociales : agora ─────────────────────────
function SolidarityGlobe({ color, animate }: { color: string; animate: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (animate && ref.current) ref.current.rotation.y += dt * 0.15 })
  const arcs = useMemo(() => {
    const r = 1.8
    const pts: THREE.Vector3[] = Array.from({ length: 12 }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 12)
      const theta = Math.PI * (1 + Math.sqrt(5)) * i
      return new THREE.Vector3().setFromSphericalCoords(r, phi, theta)
    })
    return pts.map((a, i) => {
      const b = pts[(i * 5 + 3) % pts.length]
      const mid = a.clone().add(b).multiplyScalar(0.5).setLength(r * 1.55)
      return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 32, 0.025, 6)
    })
  }, [])
  return (
    <group position={[0, 3.2, 0]} ref={ref}>
      <mesh><sphereGeometry args={[1.8, 32, 24]} /><meshStandardMaterial color="#fef3c7" emissive="#f59e0b" emissiveIntensity={0.25} roughness={0.6} /></mesh>
      <mesh scale={1.01}><sphereGeometry args={[1.8, 24, 16]} /><meshBasicMaterial color="#b45309" wireframe transparent opacity={0.35} /></mesh>
      {arcs.map((g, i) => <mesh key={i} geometry={g}><meshBasicMaterial color={color} toneMapped={false} /></mesh>)}
    </group>
  )
}

function AgoraDecor({ layout, color, animate }: DecorProps) {
  const zs = dividers(layout)
  const x = layout.width / 2 - 0.7
  return (
    <group>
      <Instances limit={64}>
        <cylinderGeometry args={[0.32, 0.38, layout.height, 20]} />
        <meshStandardMaterial color="#f5ead6" roughness={0.6} />
        {zs.flatMap((z, i) => [<Instance key={`l${i}`} position={[-x, layout.height / 2, z]} />, <Instance key={`r${i}`} position={[x, layout.height / 2, z]} />])}
      </Instances>
      <group position={layout.centerpiece}>
        {/* Gradins circulaires */}
        {[0, 1, 2].map((s) => (
          <mesh key={s} position={[0, 0.15 + s * 0.3, 0]}><cylinderGeometry args={[3.4 - s * 0.6, 3.4 - s * 0.6, 0.3, 48]} /><meshStandardMaterial color="#e7d3ae" roughness={0.7} /></mesh>
        ))}
        <SolidarityGlobe color={color} animate={animate} />
        {/* Puits de lumière */}
        <mesh position={[0, layout.height / 2, 0]}><cylinderGeometry args={[1.4, 3.2, layout.height, 32, 1, true]} /><meshBasicMaterial color="#fde68a" transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
    </group>
  )
}

export function RoomDecor(props: DecorProps) {
  switch (props.theme.key) {
    case 'dome': return <MedDecor {...props} />
    case 'eco': return <EcoDecor {...props} />
    case 'hangar': return <HangarDecor {...props} />
    case 'observatory': return <SpaceDecor {...props} />
    case 'agora': return <AgoraDecor {...props} />
    default: return <TechDecor {...props} />
  }
}
