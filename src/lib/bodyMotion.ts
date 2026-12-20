import type { Frame } from './useCameraPose'

// Adapt to shoulder width and actual detection interval. No extrapolation or
// confidence carry-over: a hidden joint must never become an observed one.
export class BodyMotion {
  private last?: Frame
  filter(f: Frame): Frame {
    const old = this.last
    const dt = old ? (f.now - old.now) / 1000 : 0
    if (
      !old?.pts ||
      !old.body ||
      !f.pts ||
      !f.body ||
      dt <= 0 ||
      dt > 0.16 ||
      old.cw !== f.cw ||
      old.ch !== f.ch ||
      Math.abs(old.body.S - f.body.S) > old.body.S * 0.45
    ) {
      this.last = f
      return f
    }
    const S = old.body.S
    const pts = f.pts.map((p, i) => {
      const q = old.pts![i]
      if (!q || q.v < 0.58 || p.v < 0.58) return p
      const d = Math.hypot(p.x - q.x, p.y - q.y) / S
      const a = 1 - Math.exp(-dt * (12 + Math.min(100, 380 * d + 800 * Math.max(0, d - 0.04))))
      return { ...p, x: q.x + (p.x - q.x) * a, y: q.y + (p.y - q.y) * a }
    })
    const a = pts[11],
      b = pts[12]
    const body = {
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
      S: S + (f.body.S - S) * (1 - Math.exp(-dt * 9)),
      noseY: f.body.noseY === null ? null : pts[0].y,
    }
    return (this.last = { ...f, pts, body })
  }
}
