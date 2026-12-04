import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Sky, Sparkles, Stars } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Exhibition } from '../services/types'
import { Building } from './Buildings'
import { OVERVIEW, useMuseumStore } from './museumStore'

interface SceneProps {
  exhibitions: Exhibition[]
  night: boolean
  quality: 'high' | 'low'
  reducedMotion: boolean
  onReady?: () => void
}

/** Générateur pseudo-aléatoire déterministe : la ville est identique à chaque visite. */
function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

function Ground({ exhibitions }: { exhibitions: Exhibition[] }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[150, 64]} />
        <meshStandardMaterial color="#14532d" roughness={1} />
      </mesh>
      {/* Esplanade centrale */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <circleGeometry args={[18, 64]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} metalness={0.1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[17.6, 18, 96]} />
        <meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
      {/* Boulevard circulaire */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} receiveShadow>
        <ringGeometry args={[46, 52, 96]} />
        <meshStandardMaterial color="#334155" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <ringGeometry args={[48.9, 49.1, 128]} />
        <meshStandardMaterial color="#60a5fa" emissive="#60a5fa" emissiveIntensity={0.8} toneMapped={false} />
      </mesh>
      {/* Allées vers chaque bâtiment */}
      {exhibitions.map((e) => {
        const len = Math.hypot(e.position_x, e.position_z)
        const angle = Math.atan2(e.position_x, e.position_z)
        return (
          <group key={e.slug} rotation={[0, angle, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, (18 + len - 12) / 2]} receiveShadow>
              <planeGeometry args={[4.5, len - 30]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, (18 + len - 12) / 2]}>
              <planeGeometry args={[0.25, len - 30]} />
              <meshStandardMaterial color={e.color} emissive={e.color} emissiveIntensity={1.4} toneMapped={false} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/** Arbres en InstancedMesh : 2 appels de rendu pour des centaines d'arbres. */
function Trees({ count, exhibitions }: { count: number; exhibitions: Exhibition[] }) {
  const trunks = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)
  const positions = useMemo(() => {
    const r = rng(2046)
    const out: [number, number, number][] = []
    let guard = 0
    while (out.length < count && guard++ < count * 20) {
      const a = r() * Math.PI * 2
      const d = 22 + r() * 110
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      if (d > 45 && d < 53) continue // boulevard
      if (exhibitions.some((e) => Math.hypot(e.position_x - x, e.position_z - z) < 15)) continue
      if (exhibitions.some((e) => { // allées
        const len = Math.hypot(e.position_x, e.position_z)
        const t = (x * e.position_x + z * e.position_z) / (len * len)
        if (t < 0 || t > 1) return false
        return Math.hypot(x - t * e.position_x, z - t * e.position_z) < 4
      })) continue
      out.push([x, z, 0.7 + r() * 0.8])
    }
    return out
  }, [count, exhibitions])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    positions.forEach(([x, z, s], i) => {
      trunks.current?.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1 * s, z), q, new THREE.Vector3(s, s, s)))
      crowns.current?.setMatrixAt(i, m.compose(new THREE.Vector3(x, 3.4 * s, z), q, new THREE.Vector3(s, s, s)))
    })
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true
  }, [positions])

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.28, 2, 6]} />
        <meshStandardMaterial color="#5b3a1e" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, positions.length]} castShadow>
        <icosahedronGeometry args={[1.6, 0]} />
        <meshStandardMaterial color="#22803f" roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  )
}

function Fountain({ animate, particles }: { animate: boolean; particles: number }) {
  const holo = useRef<THREE.Group>(null)
  const points = useRef<THREE.Points>(null)
  const seeds = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: particles }, () => ({ a: r() * Math.PI * 2, s: 0.6 + r() * 0.6, o: r() * 2 }))
  }, [particles])
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(particles * 3), 3))
    return g
  }, [particles])
  useEffect(() => () => geom.dispose(), [geom]) // libère la mémoire GPU

  useFrame((state, dt) => {
    if (!animate) return
    if (holo.current) holo.current.rotation.y += dt * 0.35
    const pos = geom.attributes.position as THREE.BufferAttribute
    const t = state.clock.elapsedTime
    seeds.forEach((p, i) => {
      const k = ((t * p.s + p.o) % 2) / 2 // 0..1
      const r = k * 3.2
      pos.setXYZ(i, Math.cos(p.a) * r, 1.4 + Math.sin(k * Math.PI) * 4.5, Math.sin(p.a) * r)
    })
    pos.needsUpdate = true
  })

  return (
    <group>
      <mesh position={[0, 0.4, 0]} receiveShadow><cylinderGeometry args={[6, 6.4, 0.8, 48]} /><meshStandardMaterial color="#e2e8f0" roughness={0.4} /></mesh>
      <mesh position={[0, 0.82, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[5.6, 48]} /><meshStandardMaterial color="#0ea5e9" metalness={0.6} roughness={0.05} transparent opacity={0.85} /></mesh>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.5, 0.8, 1.2, 16]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      <points ref={points} geometry={geom}>
        <pointsMaterial color="#a5f3fc" size={0.18} transparent opacity={0.85} depthWrite={false} />
      </points>
      {/* Monument holographique « 2046 » */}
      <group ref={holo} position={[0, 9, 0]}>
        <mesh><icosahedronGeometry args={[1.6, 1]} /><meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={1.5} wireframe toneMapped={false} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[3, 0.06, 8, 64]} /><meshStandardMaterial color="#a78bfa" emissive="#a78bfa" emissiveIntensity={2} toneMapped={false} /></mesh>
        <mesh rotation={[Math.PI / 3, 0.5, 0]}><torusGeometry args={[3.6, 0.04, 8, 64]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2} toneMapped={false} /></mesh>
      </group>
      <mesh position={[0, 4.5, 0]}><cylinderGeometry args={[0.04, 0.04, 6, 6]} /><meshStandardMaterial color="#22d3ee" emissive="#22d3ee" emissiveIntensity={2} toneMapped={false} /></mesh>
    </group>
  )
}

/** Panneaux holographiques et lampadaires le long des allées. */
function StreetFurniture({ exhibitions, night }: { exhibitions: Exhibition[]; night: boolean }) {
  return (
    <group>
      {exhibitions.map((e) => {
        const len = Math.hypot(e.position_x, e.position_z)
        const nx = e.position_x / len
        const nz = e.position_z / len
        return [24, 34].map((d) => (
          <group key={`${e.slug}-${d}`} position={[nx * d - nz * 4, 0, nz * d + nx * 4]}>
            <mesh position={[0, 2, 0]}><cylinderGeometry args={[0.08, 0.1, 4, 6]} /><meshStandardMaterial color="#94a3b8" metalness={0.8} /></mesh>
            <mesh position={[0, 4.1, 0]}><sphereGeometry args={[0.25, 10, 10]} /><meshStandardMaterial color={e.color} emissive={e.color} emissiveIntensity={night ? 3 : 1} toneMapped={false} /></mesh>
          </group>
        ))
      })}
    </group>
  )
}

/** Caméra : transitions fluides, déplacements clavier/boutons, suivi pour la mini-carte. */
function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()
  const keys = useRef(new Set<string>())
  const lastReport = useRef(0)

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      keys.current.add(e.key.toLowerCase())
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear) }
  }, [])

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    const store = useMuseumStore.getState()
    const target = c.target

    // Transition cinématique
    if (store.flyTo) {
      const tp = new THREE.Vector3(...store.flyTo.position)
      const tt = new THREE.Vector3(...store.flyTo.target)
      const k = reducedMotion ? 1 : 1 - Math.pow(0.02, dt)
      camera.position.lerp(tp, k)
      target.lerp(tt, k)
      if (camera.position.distanceTo(tp) < 0.3 && target.distanceTo(tt) < 0.3) store.fly(null)
    }

    // Déplacements : clavier (ZQSD / WASD / flèches) ou boutons directionnels
    const k = keys.current
    const forward = new THREE.Vector3().subVectors(target, camera.position).setY(0).normalize()
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0))
    const move = new THREE.Vector3()
    const speed = 28 * dt
    const pm = store.pendingMove
    if (k.has('z') || k.has('w') || k.has('arrowup') || pm === 'forward') move.add(forward)
    if (k.has('s') || k.has('arrowdown') || pm === 'back') move.sub(forward)
    if (k.has('q') || k.has('a') || k.has('arrowleft') || pm === 'left') move.sub(right)
    if (k.has('d') || k.has('arrowright') || pm === 'right') move.add(right)
    if (move.lengthSq() > 0) {
      if (store.flyTo) store.fly(null)
      move.normalize().multiplyScalar(speed)
      const next = target.clone().add(move)
      if (next.length() < 120) { target.add(move); camera.position.add(move) }
    }
    if (pm === 'zoomIn' || pm === 'zoomOut' || k.has('+') || k.has('-')) {
      const dir = new THREE.Vector3().subVectors(camera.position, target)
      const f = pm === 'zoomIn' || k.has('+') ? 1 - dt * 1.2 : 1 + dt * 1.2
      const len = THREE.MathUtils.clamp(dir.length() * f, 12, 140)
      camera.position.copy(target).add(dir.setLength(len))
    }
    if (pm === 'rotateLeft' || pm === 'rotateRight') {
      const dir = new THREE.Vector3().subVectors(camera.position, target)
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), (pm === 'rotateLeft' ? 1 : -1) * dt * 1.2)
      camera.position.copy(target).add(dir)
    }
    c.update()

    const now = performance.now()
    if (now - lastReport.current > 150) {
      lastReport.current = now
      store.setCamera({ x: camera.position.x, z: camera.position.z, angle: Math.atan2(forward.x, forward.z) })
    }
  })

  return (
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={12} maxDistance={140}
      maxPolarAngle={Math.PI / 2.15} target={[0, 0, 0]} />
  )
}

export function CityScene({ exhibitions, night, quality, reducedMotion, onReady }: SceneProps) {
  const high = quality === 'high'
  const animate = !reducedMotion
  return (
    <Canvas
      shadows={high}
      dpr={high ? [1, 1.75] : [0.7, 1]}
      gl={{ antialias: high, powerPreference: 'high-performance' }}
      camera={{ position: OVERVIEW.position, fov: 50, near: 0.5, far: 600 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; onReady?.() }}
      onPointerMissed={() => useMuseumStore.getState().select(null)}
      aria-label="Ville-musée HUMANITY 2046 en 3D"
    >
      <color attach="background" args={[night ? '#030510' : '#9cc7ef']} />
      <fog attach="fog" args={[night ? '#030510' : '#b6d5f2', 90, 260]} />
      {night ? (
        <>
          <Stars radius={200} depth={60} count={high ? 4000 : 1200} factor={4} fade speed={animate ? 0.5 : 0} />
          <ambientLight intensity={0.25} />
          <hemisphereLight args={['#3b5bdb', '#0b1028', 0.5]} />
          <directionalLight position={[40, 60, 20]} intensity={0.6} color="#a5b4fc" castShadow={high}
            shadow-mapSize={[1024, 1024]} shadow-camera-left={-80} shadow-camera-right={80} shadow-camera-top={80} shadow-camera-bottom={-80} />
        </>
      ) : (
        <>
          <Sky sunPosition={[80, 40, 30]} turbidity={6} rayleigh={1.2} />
          <ambientLight intensity={0.5} />
          <hemisphereLight args={['#dbeafe', '#14532d', 0.6]} />
          <directionalLight position={[60, 80, 30]} intensity={2.2} castShadow={high}
            shadow-mapSize={[2048, 2048]} shadow-camera-left={-80} shadow-camera-right={80} shadow-camera-top={80} shadow-camera-bottom={-80} />
        </>
      )}
      <Ground exhibitions={exhibitions} />
      <Trees count={high ? 320 : 110} exhibitions={exhibitions} />
      <Fountain animate={animate} particles={high ? 260 : 80} />
      <StreetFurniture exhibitions={exhibitions} night={night} />
      {exhibitions.map((e) => <Building key={e.slug} exhibition={e} animate={animate} quality={quality} />)}
      {high && animate && <Sparkles count={80} scale={[120, 20, 120]} position={[0, 10, 0]} size={3} speed={0.3} color="#67e8f9" />}
      <CameraRig reducedMotion={reducedMotion} />
    </Canvas>
  )
}
