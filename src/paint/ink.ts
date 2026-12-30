import type { ScreenHand } from '../lib/useCameraPose'
import { sfx } from '../lib/sfx'
type G = CanvasRenderingContext2D
export const inks = [
  ['#ff95af', '#ff1768', '#be084b'],
  ['#67eeff', '#058cff', '#2342ca'],
]
type Tip = {
  x: number
  y: number
  time: number
  shot: number
  travel: number
  side: number
  turn: number
  theta: number
}
type Drop = { x: number; y: number; vx: number; vy: number; life: number; r: number; side: number }
const tau = Math.PI * 2
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v))
function circle(g: G, x: number, y: number, r: number, c: string) {
  g.fillStyle = c
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fill()
}
// Only the pigment layer counts. The camera, cursors and flying drops never enter it.
export function coverage(pixels: Uint8ClampedArray) {
  let pink = 0,
    blue = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue
    if (pixels[i] > pixels[i + 2]) pink++
    else blue++
  }
  return [pink, blue].map((n) => Math.round((n * 4000) / pixels.length) / 10)
}
export class Ink {
  layer = document.createElement('canvas')
  g = this.layer.getContext('2d', { willReadFrequently: true })!
  tips = new Map<string, Tip>()
  drops: Drop[] = []
  sounds = 0
  hits = [0, 0]
  constructor(
    public w: number,
    public h: number,
  ) {
    this.layer.width = w
    this.layer.height = h
  }
  score() {
    return coverage(this.g.getImageData(0, 0, this.w, this.h).data)
  }
  stroke(hand: ScreenHand, now: number, fever: boolean) {
    const { w, h } = this
    const x = w * hand.x,
      y = h * hand.y,
      side = hand.id.startsWith('2') ? 1 : 0
    const p = this.tips.get(hand.id)
    if (!p || now - p.time > 220) {
      this.tips.set(hand.id, {
        x,
        y,
        time: now,
        shot: 0,
        travel: 0,
        side,
        turn: 0,
        theta: Math.atan2(y - h / 2, x - w / 2),
      })
      return
    }
    const dt = Math.max(1, now - p.time)
    const a = 1 - Math.exp(-dt / 48)
    const dx = (x - p.x) * a,
      dy = (y - p.y) * a
    p.x += dx
    p.y += dy
    p.time = now
    const theta = Math.atan2(p.y - h / 2, p.x - w / 2)
    const delta = theta - p.theta
    p.theta = theta
    const arc = Math.atan2(Math.sin(delta), Math.cos(delta))
    p.turn = Math.hypot(p.x / w - 0.5, p.y / h - 0.5) > 0.14 && Math.abs(arc) < 1.4 ? p.turn + arc : 0
    const dist = Math.hypot(dx / w, dy / h)
    const speed = (dist * 1000) / dt
    p.travel = speed > 0.32 ? p.travel + dist : Math.max(0, p.travel - dt * 0.001)
    if (p.travel < 0.078 || now - p.shot < 100) return
    p.shot = now
    p.travel = 0
    this.hits[side]++
    const power = Math.min(1, speed * 0.52)
    const r = Math.min(w, h) * (0.066 + 0.042 * power) * (fever ? 1.45 : 1)
    const angle = Math.atan2(dy, dx)
    this.splash(
      clamp(p.x + Math.cos(angle) * r * 0.6, w),
      clamp(p.y + Math.sin(angle) * r * 0.6, h),
      side,
      r,
      angle,
    )
    const other = this.tips.get(hand.id.endsWith('L') ? hand.id.slice(0, -1) + 'R' : hand.id.slice(0, -1) + 'L')
    if (other && now - other.time < 180 && Math.min(Math.abs(p.turn), Math.abs(other.turn)) > 4.6) {
      p.turn = other.turn = 0
      this.vortex[side] = now
      sfx.sparkle()
    }
    if (now - this.sounds > 145) {
      sfx.pop()
      this.sounds = now
    }
  }
  vortex = [-5000, -5000]
  nextArc = [0, 0]
  special(now: number) {
    this.vortex.forEach((start, i) => {
      if (now - start >= 800) {
        this.nextArc[i] = 0
        return
      }
      while (this.nextArc[i] < 18 && this.nextArc[i] * 42 <= now - start) {
        const n = this.nextArc[i]++,
          a = n * 0.66 + i * Math.PI
        this.splash(
          this.w * (0.5 + n * 0.022 * Math.cos(a)),
          this.h * (0.5 + n * 0.022 * Math.sin(a)),
          i,
          Math.min(this.w, this.h) * 0.085,
          a + 1.57,
        )
      }
    })
  }
  splash(x: number, y: number, side: number, r: number, angle: number) {
    const g = this.g,
      c = inks[side]
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    const blob = new Path2D()
    blob.ellipse(0, 0, r * 1.18, r * 0.83, 0, 0, tau)
    for (let i = 0; i < 13; i++) {
      const a = (i * tau) / 13,
        cos = Math.cos(a),
        sin = Math.sin(a)
      const len = r * (0.92 + 0.42 * Math.sin(i * 37 + x * 0.03) + 0.56 * Math.max(0, cos))
      const b = r * (0.09 + 0.055 * (1 + Math.cos(i * 17 + y)))
      blob.moveTo(cos * r * 0.46, sin * r * 0.46)
      blob.quadraticCurveTo(
        cos * len * 0.71 + sin * b,
        sin * len * 0.71 - cos * b,
        cos * len + sin * b * 0.5,
        sin * len - cos * b * 0.5,
      )
      blob.arc(cos * len, sin * len, b * 0.5, a - Math.PI / 2, a + Math.PI / 2)
      blob.lineTo(cos * r * 0.55 - sin * b, sin * r * 0.55 + cos * b)
      blob.closePath()
      blob.moveTo(cos * len + b, sin * len)
      blob.arc(cos * len, sin * len, b, 0, tau)
      const far = len + r * 0.53
      blob.moveTo(cos * far + b * 0.43, sin * far)
      blob.arc(cos * far, sin * far, b * 0.43, 0, tau)
      if (this.drops.length < 170)
        this.drops.push({
          x,
          y,
          vx: Math.cos(a + angle) * len * 5,
          vy: Math.sin(a + angle) * len * 5 - r,
          life: 0.43,
          r: b * 0.76,
          side,
        })
    }
    const grad = g.createRadialGradient(-r * 0.24, -r * 0.34, 0, 0, 0, r * 1.38)
    grad.addColorStop(0, c[0])
    grad.addColorStop(0.62, c[1])
    grad.addColorStop(1, c[2])
    g.strokeStyle = c[2]
    g.lineWidth = 3
    g.stroke(blob)
    g.fillStyle = grad
    g.fill(blob)
    g.lineCap = 'round'
    g.strokeStyle = '#ffffff9c'
    g.lineWidth = r * 0.074
    g.beginPath()
    g.ellipse(0, 0, r * 0.94, r * 0.64, 0, 3.68 - angle, 4.37 - angle)
    g.stroke()
    g.restore()
  }
  draw(g: G, dt: number, now: number) {
    g.clearRect(0, 0, this.w, this.h)
    g.drawImage(this.layer, 0, 0)
    this.drops = this.drops.filter((d) => {
      d.life -= dt
      if (d.life <= 0) return false
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.vy += this.h * 1.5 * dt
      const r = d.r * Math.min(1, d.life * 6)
      circle(g, d.x, d.y, r + 1, inks[d.side][2])
      circle(g, d.x, d.y - r * 0.12, r, inks[d.side][1])
      circle(g, d.x - r * 0.28, d.y - r * 0.45, r * 0.32, 'white')
      return true
    })
    for (const p of this.tips.values()) {
      if (now - p.time > 220) continue
      const r = Math.min(this.w, this.h) * 0.035
      g.save()
      g.translate(
        clamp(p.x - r - 6, this.w - r * 2 - 12) + r + 6 - p.x,
        clamp(p.y - r - 6, this.h - r * 2 - 12) + r + 6 - p.y,
      )
      circle(g, p.x, p.y, r + 6, '#201146')
      circle(g, p.x, p.y, r + 3, 'white')
      circle(g, p.x, p.y, r, inks[p.side][1])
      g.font = 'bold ' + r * 1.35 + 'px sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = 'white'
      g.fillText(String(1 + p.side), p.x, p.y)
      g.restore()
    }
  }
}
