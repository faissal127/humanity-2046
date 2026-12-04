import * as THREE from 'three'
import type { Innovation } from '../services/types'

/**
 * Cartels muséographiques dessinés sur un canvas puis utilisés comme texture.
 * Avantages : aucune police téléchargée, aucun élément DOM superposé à la 3D,
 * une seule texture par cartel (libérée au démontage).
 */
const FONT = '"Segoe UI", "Inter", "Helvetica Neue", Arial, sans-serif'

export function wrapLines(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = w
      if (lines.length === maxLines) break
    } else {
      line = test
    }
  }
  if (lines.length < maxLines && line) lines.push(line)
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + ' …'
  }
  return lines
}

function finish(canvas: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function makePlaqueTexture(inv: Innovation, accent: string, bright: boolean): THREE.CanvasTexture {
  const W = 1024, H = 640
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, bright ? '#ffffff' : '#0b1124')
  bg.addColorStop(1, bright ? '#eef2f7' : '#050816')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, W, 14)

  const ink = bright ? '#0f172a' : '#f1f5ff'
  const muted = bright ? '#475569' : '#94a3b8'

  ctx.font = `700 120px ${FONT}`
  ctx.fillStyle = accent
  ctx.fillText(String(inv.year), 56, 160)

  // Pastille historique / fiction : la distinction est visible jusque dans la 3D
  const tag = inv.is_fictional ? 'FICTION 2027-2046' : 'HISTORIQUE · SOURCÉ'
  ctx.font = `700 30px ${FONT}`
  const tw = ctx.measureText(tag).width + 40
  ctx.fillStyle = inv.is_fictional ? '#7c3aed' : '#059669'
  ctx.beginPath()
  ctx.roundRect(W - tw - 56, 92, tw, 54, 27)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillText(tag, W - tw - 36, 130)

  ctx.fillStyle = ink
  ctx.font = `700 58px ${FONT}`
  const title = wrapLines(ctx, inv.name, W - 112, 2)
  title.forEach((l, i) => ctx.fillText(l, 56, 250 + i * 66))

  ctx.fillStyle = muted
  ctx.font = `400 36px ${FONT}`
  const y0 = 250 + title.length * 66 + 30
  wrapLines(ctx, inv.summary, W - 112, 4).forEach((l, i) => ctx.fillText(l, 56, y0 + i * 48))

  ctx.font = `600 28px ${FONT}`
  ctx.fillStyle = accent
  ctx.fillText('Cliquez pour explorer  →', 56, H - 44)
  return finish(canvas)
}

/** Panneau texte simple (enseigne de portail, titre de salle). */
export function makeSignTexture(kicker: string, title: string, accent: string): THREE.CanvasTexture {
  const W = 1024, H = 256
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgba(3,6,15,0.88)'
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = accent
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, W - 6, H - 6)
  ctx.textAlign = 'center'
  ctx.fillStyle = accent
  ctx.font = `700 34px ${FONT}`
  ctx.fillText(kicker.toUpperCase(), W / 2, 78)
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 64px ${FONT}`
  ctx.fillText(wrapLines(ctx, title, W - 60, 1)[0] ?? '', W / 2, 170)
  return finish(canvas)
}
