// Smooth, responsive hand tracking for the mini-games.
// - One Euro filter: heavy smoothing when the hand is still (no jitter), light smoothing when it moves
//   fast (no lag) — the standard filter for pointing/gesture input.
// - Prediction: the camera gives ~30–60 positions per second; between them (and for a short moment if
//   tracking drops during a fast swing, when the image is blurred) the hand keeps moving on its velocity.
import type { ScreenHand } from './useCameraPose'

class LowPass {
  y = 0; init = false
  f(x: number, a: number) { this.y = this.init ? this.y + a * (x - this.y) : x; this.init = true; return this.y }
}
const alpha = (cutoff: number, dt: number) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt) }

class OneEuro {
  private x = new LowPass(); private dx = new LowPass(); private last = 0
  constructor(private minCutoff = 1.4, private beta = 0.012, private dCutoff = 1.2) {}
  filter(v: number, tMs: number) {
    const dt = this.last ? Math.max(1e-3, (tMs - this.last) / 1000) : 1 / 60
    this.last = tMs
    const prev = this.x.init ? this.x.y : v
    const d = this.dx.f((v - prev) / dt, alpha(this.dCutoff, dt))
    return this.x.f(v, alpha(this.minCutoff + this.beta * Math.abs(d), dt))
  }
}

interface Track { fx: OneEuro; fy: OneEuro; x: number; y: number; vx: number; vy: number; t: number }
export interface TrackedHand { id: string; x: number; y: number; vx: number; vy: number; speed: number; lost: boolean }

export class HandTracker {
  private tracks = new Map<string, Track>()
  /** feed raw detections (screen px) */
  update(hands: ScreenHand[], now: number) {
    for (const h of hands) {
      let tr = this.tracks.get(h.id)
      if (!tr || now - tr.t > 220 || (now-tr.t > 95 && Math.hypot(h.x-tr.x,h.y-tr.y)>120)) { tr = { fx: new OneEuro(), fy: new OneEuro(), x: h.x, y: h.y, vx: 0, vy: 0, t: now }; this.tracks.set(h.id, tr) }
      // a big jump after a short gap: re-seed so the filter doesn't drag across the screen
      const gap = now - tr.t
      const x = tr.fx.filter(h.x, now), y = tr.fy.filter(h.y, now)
      const dt = Math.max(1e-3, gap / 1000)
      const ivx = (x - tr.x) / dt, ivy = (y - tr.y) / dt
      tr.vx += (ivx - tr.vx) * 0.6; tr.vy += (ivy - tr.vy) * 0.6
      tr.x = x; tr.y = y; tr.t = now
    }
  }
  /** predicted positions for drawing / hit tests at `now` */
  list(now: number): TrackedHand[] {
    const out: TrackedHand[] = []
    for (const [id, tr] of this.tracks) {
      const age = now - tr.t
      if (age > 220) continue // gone
      // extrapolate up to 80 ms on the current velocity, then hold
      const k = Math.min(age, 65) / 1000 * Math.min(1, 1400 / Math.max(1,Math.hypot(tr.vx,tr.vy)))
      out.push({ id, x: tr.x + tr.vx * k, y: tr.y + tr.vy * k, vx: tr.vx, vy: tr.vy, speed: Math.hypot(tr.vx, tr.vy), lost: age > 80 })
    }
    return out
  }
}
