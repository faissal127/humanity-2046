import { useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import type { Exhibition } from '../services/types'
import { useMuseumStore } from './museumStore'

interface Props { exhibition: Exhibition; animate: boolean; quality: 'high' | 'low' }

/** Verre sombre réfléchissant (réutilisé par plusieurs architectures). */
function Glass({ color = '#0b1a3a', opacity = 0.82 }: { color?: string; opacity?: number }) {
  return <meshStandardMaterial color={color} metalness={0.9} roughness={0.12} transparent opacity={opacity} envMapIntensity={1.2} />
}
function Metal({ color = '#cbd5e1' }: { color?: string }) {
  return <meshStandardMaterial color={color} metalness={0.85} roughness={0.3} />
}
function Glow({ color, intensity = 1.6 }: { color: string; intensity?: number }) {
  return <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} toneMapped={false} />
}

// --- Architectures distinctes, toutes orientées vers +Z local (la façade) ---

function Tower({ c, animate }: { c: string; animate: boolean }) {
  const rings = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (animate && rings.current) rings.current.rotation.y += dt * 0.4 })
  return (
    <group>
      <mesh position={[0, 6, 0]} castShadow receiveShadow><boxGeometry args={[9, 12, 9]} /><Glass /></mesh>
      <mesh position={[0, 15.5, 0]} castShadow><boxGeometry args={[7, 7, 7]} /><Glass color="#0e2350" /></mesh>
      <mesh position={[0, 22, 0]} castShadow><boxGeometry args={[4.6, 6, 4.6]} /><Glass color="#123066" /></mesh>
      <mesh position={[0, 28, 0]}><cylinderGeometry args={[0.15, 0.15, 6, 6]} /><Metal /></mesh>
      <mesh position={[0, 31, 0]}><sphereGeometry args={[0.5, 12, 12]} /><Glow color={c} intensity={3} /></mesh>
      {[3, 9, 12.5, 19].map((y) => (
        <mesh key={y} position={[0, y, 0]}><boxGeometry args={[y > 12 ? 7.2 : 9.2, 0.18, y > 12 ? 7.2 : 9.2]} /><Glow color={c} /></mesh>
      ))}
      <group ref={rings} position={[0, 19, 0]}>
        <mesh rotation={[Math.PI / 2.3, 0, 0]}><torusGeometry args={[6.5, 0.12, 8, 48]} /><Glow color={c} /></mesh>
        <mesh rotation={[Math.PI / 1.8, 0.4, 0]}><torusGeometry args={[7.5, 0.08, 8, 48]} /><Glow color="#a78bfa" /></mesh>
      </group>
    </group>
  )
}

function Dome({ c, animate }: { c: string; animate: boolean }) {
  const ring = useRef<THREE.Mesh>(null)
  useFrame((s) => { if (animate && ring.current) ring.current.position.y = 9 + Math.sin(s.clock.elapsedTime * 1.5) * 0.4 })
  return (
    <group>
      <mesh position={[0, 2.5, 0]} castShadow receiveShadow><cylinderGeometry args={[8, 8.5, 5, 32]} /><meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.4} /></mesh>
      <mesh position={[0, 5, 0]} castShadow><sphereGeometry args={[7.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><Glass color="#1a1030" opacity={0.75} /></mesh>
      {/* Croix lumineuse symbolique de la santé */}
      <group position={[0, 3, 8.6]}>
        <mesh><boxGeometry args={[3, 0.9, 0.2]} /><Glow color={c} intensity={2.4} /></mesh>
        <mesh><boxGeometry args={[0.9, 3, 0.2]} /><Glow color={c} intensity={2.4} /></mesh>
      </group>
      <mesh ref={ring} position={[0, 9, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[4, 0.1, 8, 48]} /><Glow color={c} /></mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[Math.cos(i * Math.PI / 2 + 0.78) * 9.5, 1.5, Math.sin(i * Math.PI / 2 + 0.78) * 9.5]} castShadow>
          <cylinderGeometry args={[1.2, 1.4, 3, 16]} /><meshStandardMaterial color="#f1f5f9" roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

function Eco({ c, quality }: { c: string; quality: 'high' | 'low' }) {
  const levels = [[12, 3.2, 10], [9.5, 3, 8], [7, 3, 6], [4.5, 3, 4]] as const
  let y = 0
  return (
    <group>
      {levels.map(([w, h, d], i) => {
        const cy = y + h / 2
        y += h
        return (
          <group key={i}>
            <mesh position={[0, cy, 0]} castShadow receiveShadow><boxGeometry args={[w, h, d]} /><meshStandardMaterial color="#d6c7a8" roughness={0.8} /></mesh>
            <mesh position={[0, cy - 0.2, d / 2 + 0.01]}><planeGeometry args={[w * 0.9, h * 0.6]} /><Glass color="#0d2a22" opacity={0.9} /></mesh>
            {/* toiture végétalisée */}
            <mesh position={[0, y + 0.15, 0]} receiveShadow><boxGeometry args={[w + 0.2, 0.3, d + 0.2]} /><meshStandardMaterial color="#2f855a" roughness={1} /></mesh>
            {quality === 'high' && [-1, 1].map((s) => (
              <mesh key={s} position={[s * (w / 2 - 0.8), y + 0.9, d / 2 - 0.6]} castShadow><sphereGeometry args={[0.7, 8, 8]} /><meshStandardMaterial color="#38a169" roughness={1} /></mesh>
            ))}
          </group>
        )
      })}
      {/* panneaux solaires inclinés */}
      <mesh position={[0, y + 1, 0]} rotation={[-0.5, 0, 0]} castShadow><boxGeometry args={[4, 0.12, 2.4]} /><meshStandardMaterial color="#1e3a8a" metalness={0.8} roughness={0.2} /></mesh>
      <mesh position={[0, 0.2, 6.2]}><boxGeometry args={[12.5, 0.4, 0.4]} /><Glow color={c} /></mesh>
      {/* éolienne */}
      <group position={[7.5, 0, -2]}>
        <mesh position={[0, 6, 0]} castShadow><cylinderGeometry args={[0.15, 0.3, 12, 8]} /><Metal color="#f8fafc" /></mesh>
        <Rotor />
      </group>
    </group>
  )
}

function Rotor() {
  const ref = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.z += dt * 1.2 })
  return (
    <group ref={ref} position={[0, 12, 0.4]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 0, 0]}>
          <boxGeometry args={[0.3, 4.5, 0.08]} /><Metal color="#f8fafc" />
        </mesh>
      ))}
    </group>
  )
}

function Hangar({ c, animate }: { c: string; animate: boolean }) {
  const pod = useRef<THREE.Mesh>(null)
  useFrame((s) => { if (animate && pod.current) pod.current.position.x = Math.sin(s.clock.elapsedTime * 0.6) * 9 })
  return (
    <group>
      <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[6, 6, 18, 32, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 3, 0]}><boxGeometry args={[17.8, 6, 11.8]} /><Glass color="#0b1d3d" opacity={0.55} /></mesh>
      {[-6, -2, 2, 6].map((x) => (
        <mesh key={x} position={[x, 3.2, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[6.05, 0.1, 6, 32, Math.PI]} /><Glow color={c} /></mesh>
      ))}
      {/* rail et capsule à sustentation magnétique */}
      <mesh position={[0, 0.25, 8]}><boxGeometry args={[22, 0.3, 0.8]} /><Metal color="#64748b" /></mesh>
      <mesh ref={pod} position={[0, 1.1, 8]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.7, 3.2, 6, 12]} /><meshStandardMaterial color="#f8fafc" metalness={0.6} roughness={0.2} emissive={c} emissiveIntensity={0.3} />
      </mesh>
    </group>
  )
}

function Observatory({ c, animate }: { c: string; animate: boolean }) {
  const orbit = useRef<THREE.Group>(null)
  useFrame((_, dt) => { if (animate && orbit.current) orbit.current.rotation.y += dt * 0.5 })
  return (
    <group>
      <mesh position={[0, 3.5, 0]} castShadow receiveShadow><cylinderGeometry args={[7, 7.5, 7, 32]} /><meshStandardMaterial color="#e5e7eb" roughness={0.45} metalness={0.2} /></mesh>
      <mesh position={[0, 7, 0]} castShadow><sphereGeometry args={[6.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><Metal color="#94a3b8" /></mesh>
      <mesh position={[0, 10, 3.5]} rotation={[-0.7, 0, 0]}><boxGeometry args={[1.6, 7, 0.4]} /><Glow color={c} intensity={1.2} /></mesh>
      <mesh position={[0, 11, 4.5]} rotation={[-0.9, 0, 0]}><cylinderGeometry args={[0.6, 0.8, 5, 16]} /><Metal color="#1f2937" /></mesh>
      <group ref={orbit} position={[0, 14, 0]}>
        <mesh position={[9, 0, 0]}><sphereGeometry args={[1, 16, 16]} /><meshStandardMaterial color="#f97316" emissive="#7c2d12" emissiveIntensity={0.6} /></mesh>
        <mesh position={[-6, 1.5, 6]}><sphereGeometry args={[0.6, 16, 16]} /><meshStandardMaterial color="#38bdf8" emissive="#0c4a6e" emissiveIntensity={0.8} /></mesh>
        <mesh position={[0, -1, -10]}>
          <sphereGeometry args={[1.3, 16, 16]} /><meshStandardMaterial color="#fde68a" emissive="#a16207" emissiveIntensity={0.4} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[9, 0.04, 6, 64]} /><Glow color={c} intensity={0.8} /></mesh>
      </group>
    </group>
  )
}

function Agora({ c, animate }: { c: string; animate: boolean }) {
  const flame = useRef<THREE.Mesh>(null)
  useFrame((s) => { if (animate && flame.current) flame.current.scale.y = 1 + Math.sin(s.clock.elapsedTime * 3) * 0.15 })
  const cols = 12
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.25 + i * 0.5, 0]} receiveShadow castShadow><cylinderGeometry args={[10 - i * 1.2, 10.4 - i * 1.2, 0.5, 48]} /><meshStandardMaterial color="#f5f0e6" roughness={0.7} /></mesh>
      ))}
      {Array.from({ length: cols }).map((_, i) => {
        const a = (i / cols) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.cos(a) * 7, 4.5, Math.sin(a) * 7]} castShadow>
            <cylinderGeometry args={[0.45, 0.5, 6, 12]} /><meshStandardMaterial color="#fafaf9" roughness={0.5} />
          </mesh>
        )
      })}
      <mesh position={[0, 7.8, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[7, 0.7, 12, 48]} /><meshStandardMaterial color="#fef3c7" metalness={0.4} roughness={0.4} /></mesh>
      <mesh position={[0, 8.6, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[7, 0.12, 8, 64]} /><Glow color={c} /></mesh>
      <mesh ref={flame} position={[0, 3.2, 0]}><coneGeometry args={[0.8, 2.6, 16]} /><Glow color="#fbbf24" intensity={2.5} /></mesh>
      <pointLight position={[0, 4, 0]} color="#fbbf24" intensity={30} distance={18} />
    </group>
  )
}

export function Building({ exhibition, animate, quality }: Props) {
  const { selected, hovered, select, hover } = useMuseumStore()
  const isSel = selected === exhibition.slug
  const isHover = hovered === exhibition.slug
  const ringRef = useRef<THREE.Mesh>(null)
  const [, setTick] = useState(0)
  const x = exhibition.position_x
  const z = exhibition.position_z
  const rotY = Math.atan2(-x, -z)
  const c = exhibition.color

  useFrame((s) => {
    if (!ringRef.current) return
    const mat = ringRef.current.material as THREE.MeshStandardMaterial
    const pulse = isSel ? 1.6 + Math.sin(s.clock.elapsedTime * 4) * 0.8 : isHover ? 1.6 : 0.5
    mat.emissiveIntensity = pulse
    ringRef.current.scale.setScalar(isSel ? 1.06 + Math.sin(s.clock.elapsedTime * 3) * 0.03 : 1)
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); select(exhibition.slug); setTick((t) => t + 1) }
  const arch = exhibition.architecture
  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <group
        onClick={onClick}
        onPointerOver={(e) => { e.stopPropagation(); hover(exhibition.slug); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { hover(null); document.body.style.cursor = '' }}
      >
        {arch === 'tower' && <Tower c={c} animate={animate} />}
        {arch === 'dome' && <Dome c={c} animate={animate} />}
        {arch === 'eco' && <Eco c={c} quality={quality} />}
        {arch === 'hangar' && <Hangar c={c} animate={animate} />}
        {arch === 'observatory' && <Observatory c={c} animate={animate} />}
        {arch === 'agora' && <Agora c={c} animate={animate} />}
        {/* zone de clic élargie, invisible */}
        <mesh position={[0, 6, 0]} visible={false}><cylinderGeometry args={[11, 11, 14, 12]} /><meshBasicMaterial /></mesh>
      </group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[12, 12.6, 64]} />
        <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.5} toneMapped={false} transparent opacity={0.9} />
      </mesh>
      {/* porte lumineuse */}
      <mesh position={[0, 1.6, arch === 'agora' ? 10.5 : arch === 'hangar' ? 6.05 : 9.2]}><planeGeometry args={[2.4, 3.2]} /><Glow color={c} intensity={isSel ? 2.5 : 1} /></mesh>
      <Html position={[0, arch === 'tower' ? 34 : 19, 0]} center distanceFactor={60} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-center font-display text-[13px] font-bold tracking-wide text-white backdrop-blur-md transition ${isSel || isHover ? 'scale-110' : ''}`}
          style={{ borderColor: c, background: 'rgba(5,8,22,0.7)', boxShadow: `0 0 18px ${c}66` }}>
          {exhibition.name}
        </div>
      </Html>
    </group>
  )
}
