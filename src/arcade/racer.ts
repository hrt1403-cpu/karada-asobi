import { Run, clamp, ring, shine, stamp, type Stage } from './run'
import { DIRECTIONS } from '../data/words'
import { fruitMusic } from './fruitMusic'
import { sfx } from '../lib/sfx'

// Fixed slalom for comparable runs. Every target requires a deliberate lean.
const course = [-1, 1, -1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 1, -1]
const due = course.map((_, i) => (i < 6 ? 3 + i * 2.65 : i < 12 ? 18.4 + (i - 6) * 2.18 : 31 + (i - 12) * 1.82))
export class Racer extends Run {
  duration = 41
  private music?: ReturnType<typeof fruitMusic>
  private lateral = 0
  private cue = -1
  private boost = -5
  private road = 0
  private lastSide = 0
  get stars() {
    return this.hits >= 14 ? 3 : this.hits >= 7 ? 2 : 1
  }
  start() {
    this.music = fruitMusic('race')
  }
  stop() {
    this.music?.stop()
  }
  play({ g, w, h, models, dt, unit: u }: Stage) {
    const t = this.time,
      p = this.frame?.pts,
      b = this.frame?.body
    const visible = !!(b && p && p[11]?.v > 0.52 && p[12]?.v > 0.52)
    let lean = 0
    if (visible) {
      const a = p[11],
        c = p[12]
      lean = clamp((((c.y - a.y) * Math.sign(c.x - a.x)) / b.S) * 4.1, -1.17, 1.17)
    }
    this.lateral += (lean - this.lateral) * (1 - Math.exp(-dt * 11))
    const hot = t >= 30,
      speed = hot ? 1.45 : t > 17 ? 1.18 : 1
    if (hot) this.fever = this.duration
    this.music?.tick(hot)
    const i = this.total,
      side = course[i],
      eta = due[i] - t
    if (side && this.cue !== i) {
      this.cue = i
      const word = DIRECTIONS[side === -1 ? 0 : 1],
        lang = this.word(word, i)
      this.spoken = lang === 'en' ? word.en.toUpperCase() : word.ja
      if (this.phase === 'play') this.say(lang === 'en' ? word.en : word.jaSay, lang)
    }
    this.prompt = !visible
      ? 'かたを みせてね'
      : !side
        ? 'ゴール！'
        : side < 0
          ? '← ' + this.spoken
          : this.spoken + ' →'
    const mid = w / 2,
      lane = Math.min(w * 0.255, u * 0.36),
      base = h * 0.764,
      sky = h * 0.425
    const x = mid + lane * this.lateral
    if (side && eta <= 0) {
      const distance = Math.abs(this.lateral - side)
      if (visible && distance < 0.56) {
        const perfect = distance < 0.2
        this.boost = t
        this.lastSide = side
        this.award(
          { x, y: base - u * 0.09 },
          (hot ? 2 : 1) * ((perfect ? 40 : 25) + Math.min(this.combo, 4) * 5),
          ['#34ffee', '#ffe654', '#ff75cf', '#fff'],
          perfect ? 'PERFECT!' : '',
          30,
        )
        if (this.phase === 'play') sfx.drive()
      } else {
        this.combo = 0
        this.misses++
        this.label(mid, base - u * 0.2, 'つぎ いこう！')
      }
      this.total++
    }
    const flash = clamp(1 - (t - this.boost) / 0.68)
    this.road += dt * (speed + flash * 0.9)
    g.save()
    for (let n = 0; n < 16; n++) {
      const v = (((n + this.road * 6) % 16) / 16) ** 2
      const y = sky + (h - sky) * v
      const half = u * (0.12 + v * 0.94)
      g.strokeStyle = hot ? '#ff9ad45a' : '#86a3ff55'
      g.lineWidth = 1 + v * 2
      g.beginPath()
      g.moveTo(mid - half, y)
      g.lineTo(mid + half, y)
      g.stroke()
      for (const k of [-1, 1]) {
        g.strokeStyle = k < 0 ? '#ff4aab' : '#39efff'
        g.lineWidth = u * (0.004 + v * 0.014)
        g.beginPath()
        g.moveTo(mid + k * half, y)
        g.lineTo(mid + k * (half + u * v * 0.06), y + v * 0.046 * h)
        g.stroke()
      }
    }
    for (let n = 0; n < 32; n++) {
      const v = ((n * 0.618 + this.road * 0.43) % 1) ** 2,
        angle = n * 2.4
      const dx = w * Math.cos(angle),
        dy = h * Math.sin(angle)
      g.strokeStyle = n % 2 ? '#77fffbb0' : '#ffd1f5ab'
      g.lineWidth = 1 + v
      const length = v * (0.016 + flash * 0.13)
      g.beginPath()
      g.moveTo(mid + dx * v, sky + dy * v)
      g.lineTo(mid + dx * (v + length), sky + dy * (v + length))
      g.stroke()
    }
    if (side) {
      const q = clamp(1 - eta / 3),
        z = 0.13 + 0.87 * q * q
      const gx = mid + side * lane * z,
        gy = sky + (base - sky) * q * q,
        r = u * 0.151 * z
      const color = hot ? '#ffb5ff' : '#ffde42'
      ring(g, gx, gy, r, '#532459', r * 0.29)
      ring(g, gx, gy, r, color, r * 0.18)
      ring(g, gx, gy, r * 0.92, '#fff', r * 0.038)
      for (let n = 0; n < 8; n++) {
        const a = (n * Math.PI) / 4 + t * 1.8
        ring(g, gx + r * Math.cos(a), gy + r * Math.sin(a), r * 0.04, 'white', r * 0.044)
      }
      if (eta > 0.36) stamp(g, gx, gy, side < 0 ? '◀' : '▶', r * 0.75, color)
    }
    if (!side) {
      const q = clamp((t - due[due.length - 1]) / 0.8)
      const tile = u * (0.018 + 0.05 * q)
      const line = sky + q * q * (h - sky)
      for (let col = -9; col < 9; col++)
        for (let j = 0; j < 2; j++) {
          g.fillStyle = (col + j) % 2 ? '#190942' : 'white'
          g.fillRect(mid + col * tile, line + j * tile * 0.6, tile + 0.5, tile * 0.6 + 0.5)
        }
      stamp(g, mid, h * 0.38, 'FINISH!', u * 0.105, '#fff68e')
    }
    const size = u * 0.094
    models.put('comet', x, base, size, -this.lateral * 0.22, this.lateral * 0.27, 380)
    for (const k of [-1, 1]) {
      const ex = x + k * size * 0.54,
        ey = base + size * (0.29 + k * this.lateral * 0.11)
      const length = size * (0.9 + flash * 0.85 + 0.2 * Math.sin(t * 38))
      shine(g, ex, ey, size * 0.56, '#71fcffbb')
      g.fillStyle = hot ? '#ff8be2ac' : '#38edffac'
      g.beginPath()
      g.moveTo(ex - size * 0.18, ey)
      g.lineTo(ex + size * 0.18, ey)
      g.lineTo(ex - this.lateral * size * 0.27, Math.min(h, ey + length))
      g.fill()
    }
    if (flash > 0)
      ring(g, mid + this.lastSide * lane, base, u * (0.14 + (1 - flash) * 0.37), '#ffea83', u * 0.02 * flash)
    stamp(
      g,
      mid,
      h * 0.18,
      this.combo >= 2 ? this.combo + ' COMBO' : this.hits + ' / ' + course.length,
      u * 0.053,
      '#ffe454',
    )
    g.restore()
    return t >= this.duration
  }
}
