import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Instance, Instances, Lightformer, OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import type { Exhibition, Innovation } from '../services/types'
import { BAY_SPACING, clamp, computeGalleryLayout, type Bay, type GalleryLayout } from './galleryLayout'
import { isBright, themeFor, type RoomTheme } from './roomThemes'
import { makePlaqueTexture, makeSignTexture } from './plaques'
import { Hologram, RoomDecor } from './RoomDecor'
import { useGalleryStore } from './galleryStore'

/** Salle vers laquelle mène le portail. */
export interface RoomLink { name: string; color: string }

export interface GallerySceneProps {
  exhibition: Exhibition
  innovations: Innovation[]
  nextRoom: RoomLink | null
  quality: 'high' | 'low'
  reducedMotion: boolean
  onOpen: (inv: Innovation) => void
  onPortal: () => void
  onReady?: () => void
}

/** Libère une texture générée quand le composant disparaît (pas de fuite mémoire GPU). */
function useDisposable<T extends { dispose: () => void }>(factory: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps)
  useEffect(() => () => value.dispose(), [value])
  return value
}

// ───────────────────────── Enveloppe architecturale ─────────────────────────
function RoomShell({ layout, theme, color }: { layout: GalleryLayout; theme: RoomTheme; color: string }) {
  const { width: W, length: L } = layout
  const wallH = theme.ceiling === 'vault' ? 4.5 : theme.ceiling === 'ribs' ? 3.6 : theme.height
  const wallMat = <meshStandardMaterial color={theme.wall} emissive={theme.wallEmissive} emissiveIntensity={0.35} roughness={0.75} metalness={0.1} />
  const rows = Math.ceil(layout.bays.length / 2)
  const zs = Array.from({ length: rows + 1 }, (_, k) => L / 2 - 9 - k * BAY_SPACING)
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, L]} />
        <meshStandardMaterial color={theme.floor} roughness={theme.floorRoughness} metalness={theme.floorMetalness} />
      </mesh>
      {/* Murs */}
      <mesh position={[-W / 2, wallH / 2, 0]} receiveShadow><boxGeometry args={[0.3, wallH, L]} />{wallMat}</mesh>
      <mesh position={[W / 2, wallH / 2, 0]} receiveShadow><boxGeometry args={[0.3, wallH, L]} />{wallMat}</mesh>
      <mesh position={[0, wallH / 2, -L / 2]}><boxGeometry args={[W, wallH, 0.3]} />{wallMat}</mesh>
      <mesh position={[0, wallH / 2, L / 2]}><boxGeometry args={[W, wallH, 0.3]} />{wallMat}</mesh>
      {/* Liserés lumineux au pied des murs : guident le regard vers l'abside */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - 0.17), 0.06, 0]}><boxGeometry args={[0.04, 0.08, L - 0.4]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
      ))}

      {theme.ceiling === 'flat' && (
        <group>
          <mesh position={[0, wallH, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, L]} /><meshStandardMaterial color="#050a16" /></mesh>
          <Instances limit={64}>
            <boxGeometry args={[W - 3, 0.06, 0.18]} />
            <meshBasicMaterial color={color} toneMapped={false} />
            {Array.from({ length: Math.floor(L / 3.5) }).map((_, i) => <Instance key={i} position={[0, wallH - 0.05, L / 2 - 2 - i * 3.5]} />)}
          </Instances>
        </group>
      )}
      {theme.ceiling === 'vault' && (
        <mesh position={[0, wallH, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[W / 2, W / 2, L, 48, 1, true, Math.PI / 2, Math.PI]} />
          <meshStandardMaterial color="#ffffff" side={THREE.BackSide} roughness={0.9} />
        </mesh>
      )}
      {theme.ceiling === 'glass' && (
        <group>
          <mesh position={[0, wallH, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, L]} /><meshStandardMaterial color="#e0f2fe" transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <Instances limit={128}>
            <boxGeometry args={[W, 0.14, 0.14]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.6} roughness={0.3} />
            {Array.from({ length: Math.floor(L / 2.5) + 1 }).map((_, i) => <Instance key={i} position={[0, wallH - 0.07, L / 2 - i * 2.5]} />)}
          </Instances>
          <Instances limit={16}>
            <boxGeometry args={[0.14, 0.14, L]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.6} roughness={0.3} />
            {[-W / 4, 0, W / 4].map((x) => <Instance key={x} position={[x, wallH - 0.07, 0]} />)}
          </Instances>
        </group>
      )}
      {theme.ceiling === 'ribs' && (
        <group>
          <mesh position={[0, wallH, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[W / 2 + 0.2, W / 2 + 0.2, L, 48, 1, true, Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color="#111827" side={THREE.BackSide} metalness={0.5} roughness={0.6} />
          </mesh>
          <Instances limit={32}>
            <torusGeometry args={[W / 2, 0.18, 8, 48, Math.PI]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.3} />
            {zs.map((z) => <Instance key={z} position={[0, wallH, z]} />)}
          </Instances>
          <Instances limit={32}>
            <cylinderGeometry args={[0.5, 0.7, 0.3, 24]} />
            <meshBasicMaterial color="#fef9c3" toneMapped={false} />
            {zs.map((z) => <Instance key={z} position={[0, wallH + W / 2 - 0.6, z - BAY_SPACING / 2]} />)}
          </Instances>
        </group>
      )}
      {theme.ceiling === 'coffered' && (
        <group>
          <mesh position={[0, wallH, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, L]} /><meshStandardMaterial color="#d6c19a" roughness={0.8} /></mesh>
          <Instances limit={400}>
            <boxGeometry args={[1.5, 0.35, 1.5]} />
            <meshStandardMaterial color="#c9b086" roughness={0.8} />
            {Array.from({ length: Math.floor(L / 2) }).flatMap((_, i) => [-4.5, -2.5, 2.5, 4.5].map((x) => (
              <Instance key={`${i}${x}`} position={[x, wallH - 0.18, L / 2 - 1 - i * 2]} />
            )))}
          </Instances>
          <mesh position={[0, wallH - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[2.6, L - 2]} /><meshBasicMaterial color="#fff7d6" toneMapped={false} /></mesh>
        </group>
      )}
    </group>
  )
}

// ───────────────────────── Baie d'exposition ─────────────────────────
function ExhibitBay({ bay, inv, theme, color, height, animate, high, onOpen }: {
  bay: Bay; inv: Innovation; theme: RoomTheme; color: string; height: number; animate: boolean; high: boolean; onOpen: (i: Innovation) => void
}) {
  const holo = useRef<THREE.Group>(null)
  const focus = useGalleryStore((s) => s.focus)
  const hovered = useGalleryStore((s) => s.hovered)
  const { setFocus, setHovered } = useGalleryStore.getState()
  const active = focus === bay.index
  const hot = active || hovered === bay.index
  const accent = inv.is_fictional ? '#a78bfa' : color
  const plaque = useDisposable(() => makePlaqueTexture(inv, accent, isBright(theme)), [inv, accent, theme])

  useFrame((s, dt) => {
    if (!holo.current) return
    const target = hot ? 1.18 : 1
    holo.current.scale.lerp(new THREE.Vector3(target, target, target), Math.min(1, dt * 6))
    if (!animate) return
    holo.current.rotation.y += dt * (hot ? 1.4 : 0.45)
    holo.current.position.y = 2.05 + Math.sin(s.clock.elapsedTime * 1.2 + bay.index) * 0.08
  })

  const select = (e: { stopPropagation: () => void }) => {
    e.stopPropagation()
    if (active) onOpen(inv)
    else setFocus(bay.index)
  }
  const ceiling = theme.ceiling === 'open' ? 7 : height

  return (
    <group position={bay.position} rotation={[0, bay.rotationY, 0]}>
      <group
        onClick={select}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(bay.index); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}>
        {/* Socle */}
        <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.85, 1.2, 40]} />
          <meshStandardMaterial color={theme.plinth} metalness={0.45} roughness={0.3} />
        </mesh>
        <mesh position={[0, 1.205, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.7, 48]} />
          <meshBasicMaterial color={accent} transparent opacity={hot ? 1 : 0.6} toneMapped={false} />
        </mesh>
        <group ref={holo} position={[0, 2.05, 0]}><Hologram shape={inv.model_shape} color={accent} /></group>
        {/* Cartel mural */}
        <mesh position={[0, 3.85, -2.2]}>
          <planeGeometry args={[3.2, 2]} />
          <meshBasicMaterial map={plaque} toneMapped={false} />
        </mesh>
        <mesh position={[0, 3.85, -2.23]}>
          <planeGeometry args={[3.36, 2.16]} />
          <meshBasicMaterial color={accent} transparent opacity={hot ? 0.95 : 0.4} toneMapped={false} />
        </mesh>
        {/* Zone de clic généreuse (invisible) */}
        <mesh position={[0, 2, -0.6]} visible={false}><boxGeometry args={[2, 4, 3.2]} /><meshBasicMaterial /></mesh>
      </group>
      {/* Cône de lumière (faux volumétrique, très peu coûteux) */}
      <mesh position={[0, ceiling / 2, 0]}>
        <coneGeometry args={[1.25, ceiling, 32, 1, true]} />
        <meshBasicMaterial color={accent} transparent opacity={(hot ? 0.11 : 0.05) * (isBright(theme) ? 0.35 : 1)} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {high && <pointLight position={[0, Math.min(ceiling, 6) - 0.5, 0.8]} intensity={hot ? 14 : 7} distance={7} color={accent} />}
    </group>
  )
}

// ───────────────────────── Portail vers la salle suivante ─────────────────────────
function Portal({ layout, exhibition, nextRoom, color, animate, onPortal }: {
  layout: GalleryLayout; exhibition: Exhibition; nextRoom: RoomLink | null; color: string; animate: boolean; onPortal: () => void
}) {
  const veil = useRef<THREE.MeshBasicMaterial>(null)
  const [hover, setHover] = useState(false)
  const target = nextRoom?.color ?? '#22d3ee'
  const title = useDisposable(() => makeSignTexture(`Salle ${exhibition.order}`, exhibition.name, color), [exhibition, color])
  const sign = useDisposable(() => makeSignTexture(nextRoom ? 'Salle suivante' : 'Fin du parcours', nextRoom ? nextRoom.name : 'Retour à la ville', target), [nextRoom, target])
  useFrame(({ clock }) => {
    if (veil.current) veil.current.opacity = (hover ? 0.75 : 0.5) + (animate ? Math.sin(clock.elapsedTime * 2) * 0.12 : 0)
  })
  return (
    <group position={layout.portal}>
      <mesh position={[0, 6.1, 0.05]}><planeGeometry args={[6, 1.5]} /><meshBasicMaterial map={title} toneMapped={false} transparent /></mesh>
      <group onClick={(e) => { e.stopPropagation(); onPortal() }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}>
        <mesh position={[0, 0, 0.1]} scale={[1, 1.45, 1]}><torusGeometry args={[2, 0.14, 12, 64, Math.PI]} /><meshBasicMaterial color={target} toneMapped={false} /></mesh>
        <mesh position={[0, 0, 0.08]} scale={[1, 1.45, 1]}>
          <circleGeometry args={[1.9, 48, 0, Math.PI]} />
          <meshBasicMaterial ref={veil} color={target} transparent opacity={0.5} toneMapped={false} />
        </mesh>
        <mesh position={[0, 3.35, 0.15]}><planeGeometry args={[3.6, 0.9]} /><meshBasicMaterial map={sign} toneMapped={false} transparent /></mesh>
        {/* Zone de clic généreuse couvrant l'arche et son enseigne */}
        <mesh position={[0, 2, 0.6]} visible={false}><boxGeometry args={[4.6, 4.2, 0.4]} /><meshBasicMaterial /></mesh>
      </group>
    </group>
  )
}

// ───────────────────────── Caméra : cadrage, marche, orbite contenue ─────────────────────────
const WALK_KEYS: Record<string, 'forward' | 'back' | 'left' | 'right'> = {
  z: 'forward', w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back', q: 'left', a: 'left', d: 'right',
}

function GalleryCamera({ layout, reduced, maxY }: { layout: GalleryLayout; reduced: boolean; maxY: number }) {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera)
  const focus = useGalleryStore((s) => s.focus)
  const resetTick = useGalleryStore((s) => s.resetTick)
  const goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null)
  const keys = useRef(new Set<string>())
  const tmp = useMemo(() => ({ fwd: new THREE.Vector3(), right: new THREE.Vector3(), move: new THREE.Vector3() }), [])

  useEffect(() => {
    const v = focus === null ? layout.entranceView : layout.bays[focus]?.view
    if (!v) return
    const g = { p: new THREE.Vector3(...v.position), t: new THREE.Vector3(...v.target) }
    if (reduced && controls.current) {
      camera.position.copy(g.p)
      controls.current.target.copy(g.t)
      goal.current = null
    } else {
      goal.current = g
    }
  }, [focus, resetTick, layout, reduced, camera])

  useEffect(() => {
    camera.position.set(...layout.entranceView.position)
    controls.current?.target.set(...layout.entranceView.target)
  }, [layout, camera])

  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (!typing(e) && WALK_KEYS[k]) { keys.current.add(k); if (k.startsWith('arrow')) e.preventDefault() }
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear) }
  }, [])

  useFrame((_, rawDt) => {
    const c = controls.current
    if (!c) return
    const dt = Math.min(rawDt, 0.05)
    const { walk } = useGalleryStore.getState()
    const dirs = new Set([...keys.current].map((k) => WALK_KEYS[k]))
    if (walk) dirs.add(walk)

    if (dirs.size) {
      goal.current = null
      if (useGalleryStore.getState().touring) useGalleryStore.getState().setTouring(false)
      tmp.fwd.subVectors(c.target, camera.position).setY(0).normalize()
      tmp.right.crossVectors(tmp.fwd, THREE.Object3D.DEFAULT_UP)
      tmp.move.set(0, 0, 0)
      if (dirs.has('forward')) tmp.move.add(tmp.fwd)
      if (dirs.has('back')) tmp.move.sub(tmp.fwd)
      if (dirs.has('right')) tmp.move.add(tmp.right)
      if (dirs.has('left')) tmp.move.sub(tmp.right)
      tmp.move.normalize().multiplyScalar(5.5 * dt)
      camera.position.add(tmp.move)
      c.target.add(tmp.move)
    }

    if (goal.current) {
      const k = 1 - Math.exp(-dt * 3.2)
      camera.position.lerp(goal.current.p, k)
      c.target.lerp(goal.current.t, k)
      if (camera.position.distanceTo(goal.current.p) < 0.03 && c.target.distanceTo(goal.current.t) < 0.03) goal.current = null
    }

    // La caméra ne traverse jamais les murs, le sol ou le plafond
    const b = layout.bounds
    camera.position.set(clamp(camera.position.x, b.minX, b.maxX), clamp(camera.position.y, 0.8, maxY), clamp(camera.position.z, b.minZ, b.maxZ))
    c.target.set(clamp(c.target.x, b.minX - 1, b.maxX + 1), clamp(c.target.y, 0.3, maxY + 2), clamp(c.target.z, b.minZ - 1, b.maxZ))
    c.update()
  })

  return (
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={1.5} maxDistance={18}
      maxPolarAngle={Math.PI * 0.6} rotateSpeed={0.6} zoomSpeed={0.8} screenSpacePanning={false} />
  )
}

// ───────────────────────── Scène complète ─────────────────────────
export function GalleryScene({ exhibition, innovations, nextRoom, quality, reducedMotion, onOpen, onPortal, onReady }: GallerySceneProps) {
  const theme = themeFor(exhibition.architecture)
  const layout = useMemo(() => computeGalleryLayout(innovations.length, theme.height), [innovations.length, theme.height])
  const high = quality === 'high'
  const animate = !reducedMotion
  const color = exhibition.color
  const open = theme.ceiling === 'open'
  const maxY = open ? 9 : (theme.ceiling === 'vault' || theme.ceiling === 'ribs' ? theme.height - 1 : theme.height - 0.6)

  return (
    <Canvas
      shadows={high}
      dpr={high ? [1, 1.75] : [0.75, 1]}
      camera={{ position: layout.entranceView.position, fov: 55, near: 0.1, far: 400 }}
      gl={{ antialias: high, powerPreference: 'high-performance' }}
      onCreated={() => onReady?.()}
      aria-label={`Salle ${exhibition.name} en 3D : ${innovations.length} expositions`}
    >
      <color attach="background" args={[theme.background]} />
      <fog attach="fog" args={[theme.fog, 14, open ? 500 : layout.length * 1.6]} />
      <ambientLight intensity={theme.ambient} />
      <hemisphereLight args={[theme.keyLight, theme.floor, 0.45]} />
      <directionalLight position={[6, 14, layout.length / 3]} intensity={isBright(theme) ? 1.4 : 0.6} color={theme.keyLight}
        castShadow={high} shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12}
        shadow-camera-top={layout.length / 2} shadow-camera-bottom={-layout.length / 2} />
      <pointLight position={[layout.centerpiece[0], 5.5, layout.centerpiece[2]]} intensity={45} distance={20} color={color} />

      {/* Reflets : environnement lumineux généré localement, rendu une seule fois (aucun fichier HDR téléchargé) */}
      {high && (
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2} color={theme.keyLight} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 40, 1]} />
          <Lightformer form="rect" intensity={1.5} color={color} position={[-8, 3, 0]} rotation-y={Math.PI / 2} scale={[40, 2, 1]} />
          <Lightformer form="rect" intensity={1.5} color={color} position={[8, 3, 0]} rotation-y={-Math.PI / 2} scale={[40, 2, 1]} />
        </Environment>
      )}

      <RoomShell layout={layout} theme={theme} color={color} />
      <RoomDecor layout={layout} theme={theme} color={color} animate={animate} high={high} />
      {innovations.map((inv, i) => (
        <ExhibitBay key={inv.slug} bay={layout.bays[i]} inv={inv} theme={theme} color={color} height={theme.height}
          animate={animate} high={high} onOpen={onOpen} />
      ))}
      <Portal layout={layout} exhibition={exhibition} nextRoom={nextRoom} color={color} animate={animate} onPortal={onPortal} />
      <GalleryCamera layout={layout} reduced={reducedMotion} maxY={maxY} />
    </Canvas>
  )
}

export default GalleryScene
