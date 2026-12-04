import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'

/** Terre de 2046 : globe procédural, lumières des villes et anneau orbital (aucune texture externe). */
function Earth({ animate, lights }: { animate: boolean; lights: number }) {
  const group = useRef<THREE.Group>(null)
  const cityGeom = useMemo(() => {
    const pts = new Float32Array(lights * 3)
    let s = 42
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
    for (let i = 0; i < lights; i++) {
      // concentration des lumières dans des « bandes continentales »
      const u = r()
      const v = Math.acos(2 * (0.25 + r() * 0.5) - 1)
      const theta = u * Math.PI * 2 + Math.sin(v * 3) * 0.6
      const rad = 2.02
      pts.set([rad * Math.sin(v) * Math.cos(theta), rad * Math.cos(v), rad * Math.sin(v) * Math.sin(theta)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    return g
  }, [lights])
  useEffect(() => () => cityGeom.dispose(), [cityGeom])
  useFrame((_, dt) => { if (animate && group.current) group.current.rotation.y += dt * 0.08 })
  return (
    <group rotation={[0.3, 0, 0.15]}>
      <group ref={group}>
        <mesh><sphereGeometry args={[2, 64, 64]} /><meshStandardMaterial color="#0b3b6f" emissive="#06264a" emissiveIntensity={0.6} roughness={0.7} metalness={0.1} /></mesh>
        <mesh><sphereGeometry args={[2.005, 32, 32]} /><meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.07} /></mesh>
        <points geometry={cityGeom}><pointsMaterial color="#fde68a" size={0.025} transparent opacity={0.9} /></points>
      </group>
      <mesh scale={1.12}><sphereGeometry args={[2, 48, 48]} /><meshBasicMaterial color="#22d3ee" transparent opacity={0.08} side={THREE.BackSide} /></mesh>
      <mesh rotation={[Math.PI / 2.2, 0, 0]}><torusGeometry args={[3, 0.012, 8, 128]} /><meshBasicMaterial color="#a78bfa" /></mesh>
      <mesh rotation={[Math.PI / 1.8, 0.4, 0]}><torusGeometry args={[3.4, 0.008, 8, 128]} /><meshBasicMaterial color="#22d3ee" /></mesh>
    </group>
  )
}

export function EarthIntro({ animate, quality }: { animate: boolean; quality: 'high' | 'low' }) {
  return (
    <Canvas dpr={quality === 'high' ? [1, 1.75] : [0.7, 1]} camera={{ position: [0, 0, 7.2], fov: 45 }} aria-hidden>
      <ambientLight intensity={0.3} />
      <directionalLight position={[-5, 3, 5]} intensity={2.2} color="#bfdbfe" />
      <Stars radius={80} depth={40} count={quality === 'high' ? 3000 : 900} factor={3} fade speed={animate ? 0.6 : 0} />
      <Earth animate={animate} lights={quality === 'high' ? 2500 : 800} />
    </Canvas>
  )
}
