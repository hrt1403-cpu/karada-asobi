import {layerRatio} from './quality'
// Canvas effects shared by the mini-games: hand cursors, particles, floating text.
import type { ScreenHand } from './useCameraPose'

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; star: boolean }
export interface Floater { x: number; y: number; text: string; born: number; color: string; size: number }

export function burst(list: Particle[], x: number, y: number, colors: string[], n = 22, speed = 420) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.65)
    list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0, max: 0.6 + Math.random() * 0.5, color: colors[i % colors.length], size: 5 + Math.random() * 7, star: i % 3 === 0 })
  }
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  g.closePath(); g.fill()
}

export function drawParticles(g: CanvasRenderingContext2D, list: Particle[], dt: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life += dt
    if (p.life > p.max) { list.splice(i, 1); continue }
    p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt
    g.globalAlpha = 1 - p.life / p.max
    g.fillStyle = p.color
    if (p.star) star(g, p.x, p.y, p.size)
    else { g.beginPath(); g.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2); g.fill() }
  }
  g.globalAlpha = 1
}

export function drawFloaters(g: CanvasRenderingContext2D, list: Floater[], now: number) {
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i], t = (now - f.born) / 1000
    if (t > 1.2) { list.splice(i, 1); continue }
    g.globalAlpha = Math.min(1, 2.4 - t * 2)
    g.font = `900 ${f.size}px "M PLUS Rounded 1c", system-ui, sans-serif`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    // keep the whole word on screen (e.g. "PERFECT!" near an edge)
    const half = g.measureText(f.text).width / 2 + 6, cw = g.canvas.clientWidth || 9999
    const x = Math.min(cw - half, Math.max(half, f.x))
    g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(f.text, x, f.y - t * 60)
    g.fillStyle = f.color; g.fillText(f.text, x, f.y - t * 60)
  }
  g.globalAlpha = 1
}

/** Smoothly-following glowing hand markers, so the child sees "this yellow ball is my hand". */
export class HandCursors {
  pos = new Map<string, { x: number; y: number; seen: number }>()
  update(hands: ScreenHand[], now: number) {
    for (const h of hands) {
      const p = this.pos.get(h.id)
      if (!p || now - p.seen > 300) this.pos.set(h.id, { x: h.x, y: h.y, seen: now })
      else { p.x += (h.x - p.x) * 0.7; p.y += (h.y - p.y) * 0.7; p.seen = now }
    }
  }
  list(now: number) { return [...this.pos.entries()].filter(([, p]) => now - p.seen < 250).map(([id, p]) => ({ id, x: p.x, y: p.y })) }
  draw(g: CanvasRenderingContext2D, now: number, r = 17) {
    for (const h of this.list(now)) {
      const glow = g.createRadialGradient(h.x, h.y, r * 0.3, h.x, h.y, r * 2.1)
      glow.addColorStop(0, 'rgba(255,214,60,.55)'); glow.addColorStop(1, 'rgba(255,214,60,0)')
      g.fillStyle = glow; g.beginPath(); g.arc(h.x, h.y, r * 2.1, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#FFD23C'; g.strokeStyle = '#fff'; g.lineWidth = 4
      g.beginPath(); g.arc(h.x, h.y, r, 0, Math.PI * 2); g.fill(); g.stroke()
    }
  }
}

export function fitCanvas(c: HTMLCanvasElement) {
  const cw = c.clientWidth, ch = c.clientHeight, dpr = layerRatio(c)
  if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr) }
  const g = c.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, cw, ch)
  return { g, cw, ch }
}

export const easeOutBack = (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) }

/** Rounded text label centred at (x, y). */
export function pill(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, bg: string, fg: string) {
  g.font = `900 ${size}px "M PLUS Rounded 1c", system-ui, sans-serif`
  const w = g.measureText(text).width + size * 1.1, h = size * 1.7, r = h / 2
  g.fillStyle = bg
  g.beginPath()
  g.moveTo(x - w / 2 + r, y - h / 2); g.lineTo(x + w / 2 - r, y - h / 2); g.arc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2)
  g.lineTo(x - w / 2 + r, y + h / 2); g.arc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fill()
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + size * 0.04)
}
