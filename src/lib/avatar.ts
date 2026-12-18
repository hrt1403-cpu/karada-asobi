// A cartoon "fox-hoodie kid" drawn from the child's pose, in screen coordinates.
// It moves exactly like the child, so they can see where their hands are without seeing the camera image.
export interface SP { x: number; y: number; v: number }

const INK = '#24325F'
const HOOD = '#FF8A3D'
const HOOD_DARK = '#E0661C'
const SKIN = '#FFDDBE'
const PANTS = '#3D5BD9'
const MITT = '#FFF6E8'

const ok = (p: SP | undefined, t = 0.4): p is SP => !!p && p.v >= t
const dist = (a: SP, b: SP) => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a: SP, b: SP): SP => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) })

export class Avatar {
  private cur: SP[] | null = null
  private lastSeen = 0

  /** Call every render frame with the latest screen points (or null); motion is eased for smoothness. */
  update(pts: SP[] | null, now: number) {
    if (!pts || pts.length < 29) { if (now - this.lastSeen > 400) this.cur = null; return }
    this.lastSeen = now
    if (!this.cur) { this.cur = pts.map(p => ({ ...p })); return }
    this.cur = this.cur.map((c, i) => ({ x: c.x + (pts[i].x - c.x) * 0.5, y: c.y + (pts[i].y - c.y) * 0.5, v: pts[i].v }))
  }

  private geom() {
    const p = this.cur
    if (!p) return null
    const shL = p[11], shR = p[12]
    const hasSh = ok(shL) && ok(shR)
    const S = hasSh ? Math.max(18, dist(shL, shR)) : 0
    const earW = ok(p[7], 0.3) && ok(p[8], 0.3) ? dist(p[7], p[8]) : 0
    const E = Math.max(earW, S * 0.5, 14)
    // "down" = perpendicular to the shoulder line
    let nx = 0, ny = 1
    if (hasSh) { const vx = shR.x - shL.x, vy = shR.y - shL.y, n = Math.hypot(vx, vy) || 1; nx = -vy / n; ny = vx / n; if (ny < 0) { nx = -nx; ny = -ny } }
    return { p, shL, shR, hasSh, S: S || E * 1.9, E, nx, ny }
  }

  /** Body, legs, arms and head — draw BEFORE game objects. */
  drawBody(g: CanvasRenderingContext2D) {
    const G = this.geom()
    if (!G) return
    const { p, shL, shR, hasSh, S, E, nx, ny } = G
    g.lineCap = 'round'; g.lineJoin = 'round'
    const limb = (a: SP, b: SP, w: number, col: string) => {
      g.strokeStyle = INK; g.lineWidth = w + 6; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
      g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
    }
    if (hasSh) {
      const hipL = ok(p[23]) ? p[23] : { x: shL.x + nx * S * 1.3 + (shR.x - shL.x) * 0.12, y: shL.y + ny * S * 1.3, v: 1 }
      const hipR = ok(p[24]) ? p[24] : { x: shR.x + nx * S * 1.3 - (shR.x - shL.x) * 0.12, y: shR.y + ny * S * 1.3, v: 1 }
      // legs
      for (const [h, k, a] of [[hipL, p[25], p[27]], [hipR, p[26], p[28]]] as const) {
        if (!ok(k)) continue
        limb(h, k, S * 0.34, PANTS)
        if (ok(a)) {
          limb(k, a, S * 0.3, PANTS)
          g.fillStyle = INK; g.beginPath(); g.ellipse(a.x, a.y + S * 0.06, S * 0.2, S * 0.12, 0, 0, Math.PI * 2); g.fill()
        }
      }
      // fox tail, peeking out beside the hips
      {
        const hm = mid(hipL, hipR), side = hipR.x > hipL.x ? 1 : -1
        const bx = hm.x + side * S * 0.55, by = hm.y - S * 0.05
        g.fillStyle = HOOD; g.strokeStyle = INK; g.lineWidth = 3
        g.beginPath(); g.moveTo(hm.x + side * S * 0.25, hm.y); g.quadraticCurveTo(bx + side * S * 0.6, by + S * 0.1, bx + side * S * 0.35, by - S * 0.75)
        g.quadraticCurveTo(bx - side * S * 0.05, by - S * 0.3, hm.x + side * S * 0.2, hm.y - S * 0.25); g.closePath(); g.fill(); g.stroke()
        g.fillStyle = '#FFF6EC'; g.beginPath(); g.arc(bx + side * S * 0.33, by - S * 0.68, S * 0.12, 0, Math.PI * 2); g.fill()
      }
      // torso: soft, rounded hoodie (thick round-joined stroke of the same colour)
      const inset = 0.12
      const tl = { x: shL.x + (shR.x - shL.x) * inset, y: shL.y }, tr = { x: shR.x - (shR.x - shL.x) * inset, y: shR.y }
      const torso = () => { g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tr.x, tr.y); g.lineTo(hipR.x, hipR.y); g.lineTo(hipL.x, hipL.y); g.closePath() }
      g.strokeStyle = INK; g.lineWidth = S * 0.5 + 6; torso(); g.stroke()
      g.fillStyle = HOOD; g.strokeStyle = HOOD; g.lineWidth = S * 0.5; torso(); g.fill(); g.stroke()
      const c = mid(mid(shL, shR), mid(hipL, hipR))
      g.fillStyle = '#FFF3E3'; g.beginPath(); g.ellipse(c.x - nx * S * 0.05, c.y - ny * S * 0.05, S * 0.26, S * 0.3, Math.atan2(ny, nx) - Math.PI / 2, 0, Math.PI * 2); g.fill()
      // arms
      for (const [s, e, w] of [[shL, p[13], p[15]], [shR, p[14], p[16]]] as const) {
        if (!ok(e, 0.3)) continue
        limb(s, e, S * 0.27, HOOD)
        if (ok(w, 0.3)) limb(e, w, S * 0.24, HOOD)
      }
    }
    // head
    const nose = p[0]
    let cx: number, cy: number, tilt = 0
    if (ok(p[7], 0.3) && ok(p[8], 0.3)) {
      const [l, r] = p[7].x < p[8].x ? [p[7], p[8]] : [p[8], p[7]]
      tilt = Math.atan2(r.y - l.y, r.x - l.x)
      cx = (l.x + r.x) / 2; cy = (l.y + r.y) / 2
    } else if (ok(nose, 0.3)) { cx = nose.x; cy = nose.y } else return
    const R = E * 0.88 // big, child-like head
    cx -= nx * E * 0.08; cy -= ny * E * 0.08
    g.save(); g.translate(cx, cy); g.rotate(tilt)
    // fox ears
    for (const sd of [-1, 1]) {
      g.fillStyle = HOOD; g.strokeStyle = INK; g.lineWidth = 3
      g.beginPath(); g.moveTo(sd * R * 0.35, -R * 0.95); g.lineTo(sd * R * 0.95, -R * 1.65); g.lineTo(sd * R * 1.0, -R * 0.55); g.closePath(); g.fill(); g.stroke()
      g.fillStyle = '#3A2A2A'; g.beginPath(); g.moveTo(sd * R * 0.55, -R * 0.95); g.lineTo(sd * R * 0.9, -R * 1.4); g.lineTo(sd * R * 0.92, -R * 0.8); g.closePath(); g.fill()
    }
    // hood + face
    g.fillStyle = HOOD; g.strokeStyle = INK; g.lineWidth = 3
    g.beginPath(); g.arc(0, 0, R * 1.12, 0, Math.PI * 2); g.fill(); g.stroke()
    g.strokeStyle = HOOD_DARK; g.lineWidth = 2; g.beginPath(); g.arc(0, R * 0.05, R * 0.95, Math.PI * 1.05, Math.PI * 1.95); g.stroke()
    g.fillStyle = SKIN; g.beginPath(); g.arc(0, R * 0.08, R * 0.86, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#5B3A29'; g.beginPath(); g.ellipse(0, -R * 0.52, R * 0.62, R * 0.26, 0, Math.PI, 0); g.fill()
    g.fillStyle = INK
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * R * 0.32, R * 0.02, R * 0.09, R * 0.12, 0, 0, Math.PI * 2); g.fill() }
    g.fillStyle = '#fff'
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * R * 0.32 + R * 0.03, -R * 0.03, R * 0.035, 0, Math.PI * 2); g.fill() }
    g.fillStyle = 'rgba(255,120,150,.45)'
    for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * R * 0.55, R * 0.25, R * 0.13, 0, Math.PI * 2); g.fill() }
    g.strokeStyle = INK; g.lineWidth = Math.max(2.5, R * 0.07)
    g.beginPath(); g.arc(0, R * 0.22, R * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke()
    g.restore()
  }

  /** Mittens — draw AFTER game objects so the child always sees their hands on top. */
  drawHands(g: CanvasRenderingContext2D) {
    const G = this.geom()
    if (!G) return
    const { p, S } = G
    for (const [w, ix, th] of [[p[15], p[19], p[21]], [p[16], p[20], p[22]]] as const) {
      if (!ok(w, 0.3)) continue
      const c = ok(ix, 0.3) ? { x: w.x + (ix.x - w.x) * 0.85, y: w.y + (ix.y - w.y) * 0.85 } : w
      const r = Math.max(9, S * 0.19)
      g.fillStyle = MITT; g.strokeStyle = INK; g.lineWidth = 3
      if (ok(th, 0.3)) { const tx = c.x + (th.x - c.x) * 0.9, ty = c.y + (th.y - c.y) * 0.9; g.beginPath(); g.arc(tx, ty, r * 0.45, 0, Math.PI * 2); g.fill(); g.stroke() }
      g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill(); g.stroke()
      g.fillStyle = HOOD; g.beginPath(); g.arc(c.x, c.y, r * 0.35, 0, Math.PI * 2); g.fill()
    }
  }
}
