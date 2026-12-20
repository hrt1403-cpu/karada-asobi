import type { ScreenHand } from './useCameraPose'

class LowPass {
  y = 0
  init = false
  f(x: number, a: number) {
    this.y = this.init ? this.y + a * (x - this.y) : x
    this.init = true
    return this.y
  }
}
const alpha = (cutoff: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * cutoff)
  return 1 / (1 + tau / dt)
}

class OneEuro {
  private x = new LowPass()
  private dx = new LowPass()
  private last = 0
  constructor(
    private minCutoff = 1.4,
    private beta = 0.012,
    private dCutoff = 1.2,
  ) {}
  filter(v: number, tMs: number) {
    const dt = this.last ? Math.max(1e-3, (tMs - this.last) / 1000) : 1 / 60
    this.last = tMs
    const prev = this.x.init ? this.x.y : v
    const d = this.dx.f((v - prev) / dt, alpha(this.dCutoff, dt))
    return this.x.f(v, alpha(this.minCutoff + this.beta * Math.abs(d), dt))
  }
}

type Point = { x: number; y: number }
interface Track extends Point {
  fx: OneEuro
  fy: OneEuro
  vx: number
  vy: number
  t: number
  visible: boolean
  draw: Point
  rendered: number
  scale: number
  previous?: Point
}
export interface TrackedHand extends Point {
  id: string
  vx: number
  vy: number
  speed: number
  lost: boolean
}
type Sample = TrackedHand & { id: ScreenHand['id']; prev: Point }

export class HandTracker {
  private tracks = new Map<ScreenHand['id'], Track>()
  private width = 0
  private height = 0
  update(hands: ScreenHand[], now: number, scale = 140, width = 0, height = 0) {
    if (width !== this.width || height !== this.height) this.tracks.clear()
    this.width = width
    this.height = height
    for (const [id, tr] of this.tracks) {
      if (!hands.some((h) => h.id === id && Number.isFinite(h.x + h.y))) tr.visible = false
    }
    for (const { id, x, y } of hands) {
      if (!Number.isFinite(x + y)) continue
      let tr = this.tracks.get(id)
      if (tr && now <= tr.t) continue
      if (!tr || !tr.visible || now - tr.t > 145 || Math.hypot(x - tr.x, y - tr.y) > scale * 4) {
        const bridge =
          tr && now - tr.t < 180 && Math.hypot(x - tr.draw.x, y - tr.draw.y) < scale * 0.65 ? tr : undefined
        const beta = 1.8 / scale
        tr = {
          fx: new OneEuro(1.6, beta),
          fy: new OneEuro(1.6, beta),
          x,
          y,
          t: now,
          vx: 0,
          vy: 0,
          visible: true,
          draw: bridge?.draw ?? { x, y },
          rendered: bridge?.rendered ?? now,
          scale,
        }
        this.tracks.set(id, tr)
      }
      const dt = Math.max(0.001, (now - tr.t) / 1000)
      const nx = tr.fx.filter(x, now),
        ny = tr.fy.filter(y, now)
      const blend = 1 - Math.exp(-dt * 35)
      tr.vx += ((nx - tr.x) / dt - tr.vx) * blend
      tr.vy += ((ny - tr.y) / dt - tr.vy) * blend
      tr.x = nx
      tr.y = ny
      tr.t = now
      tr.scale = scale
    }
  }
  // Collision sweeps join consecutive observations only, never a reacquired hand.
  list(now: number): Sample[] {
    const out: Sample[] = []
    for (const [id, tr] of this.tracks) {
      if (!tr.visible || now - tr.t > 145) {
        tr.previous = undefined
        continue
      }
      const { x, y, vx, vy } = tr
      out.push({ id, x, y, vx, vy, speed: Math.hypot(vx, vy), lost: false, prev: tr.previous ?? { x, y } })
      tr.previous = { x, y }
    }
    return out
  }
  // Render at display cadence. Coast briefly, then settle on the last known position.
  display(now: number): Sample[] {
    const out: Sample[] = []
    for (const [id, tr] of this.tracks) {
      const age = Math.max(0, now - tr.t)
      if (age > 180) continue
      const speed = Math.hypot(tr.vx, tr.vy)
      const lead =
        Math.min(0.042, (age + 12) / 1000, (0.18 * tr.scale) / Math.max(1, speed)) *
        Math.max(0, 1 - Math.max(0, age - 45) / 70)
      const dt = Math.max(0, now - tr.rendered) / 1000
      const ease = 1 - Math.exp(-dt * Math.min(100, 42 + (speed / tr.scale) * 6))
      const prev = tr.draw
      const x = prev.x + (tr.x + tr.vx * lead - prev.x) * ease
      const y = prev.y + (tr.y + tr.vy * lead - prev.y) * ease
      tr.draw = { x, y }
      tr.rendered = now
      out.push({ id, x, y, vx: tr.vx, vy: tr.vy, speed, lost: !tr.visible || age > 145, prev })
    }
    return out
  }
}
