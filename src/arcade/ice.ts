import { Run, rand, choose, sweep, ring, shine, type Stage } from './run'
import { sfx } from '../lib/sfx'
import { langFor } from '../lib/mini'
const kinds = { normal: 10, fire: 20, gold: 50, star: 100 }
type Shot = {
  x: number
  y: number
  ax: number
  ay: number
  r: number
  t: number
  who: number
  kind: keyof typeof kinds
  speed: number
}
export class Ice extends Run {
  shots: Shot[] = []
  next = 0.45
  lastVoice = -4
  play({ models, g, w, h, hands, unit }: Stage) {
    const t = this.time
    if (t >= 60) return true
    if (t >= this.next && t < 58) {
      const n = Math.random(),
        who = choose([0, 1, 2])
      let kind: Shot['kind'] = n < 0.065 ? 'star' : n < 0.2 ? 'gold' : n < 0.42 ? 'fire' : 'normal'
      if (import.meta.env?.DEV) {
        const dev = window as unknown as { __forceNext?: Shot['kind'] }
        kind = dev.__forceNext ?? kind
        dev.__forceNext = undefined
      }
      const x = w * (0.22 + who * 0.28),
        y = h * 0.41
      this.shots.push({
        x,
        y,
        who,
        ax: rand(0.16, 0.84) * w,
        ay: rand(0.33, 0.78) * h,
        r: 0,
        t,
        kind,
        speed: (1.74 - 0.012 * t) * (kind === 'fire' ? 0.79 : 1),
      })
      this.next = t + 1.96 - t * 0.018
      this.total++
    }
    for (let i = 0; i < 3; i++) {
      const kick = this.shots.some((b) => b.who === i && t - b.t < 0.34)
      const x = w * (0.22 + 0.28 * i),
        y = h * 0.32
      models.put(
        i === 1 ? 'bearRed' : 'bear',
        x,
        y + unit * Math.sin(t * 4 + i) * 0.012,
        unit * 0.086,
        kick ? -0.39 : 0.06 * Math.sin(t * 3 + i),
        kick ? 0.46 : 0,
        -350,
      )
    }
    this.shots = this.shots.filter((b) => {
      const u = (t - b.t) / b.speed,
        prev = { x: b.x, y: b.y }
      const z = u * u
      b.x = w * (0.22 + b.who * 0.28) * (1 - z) + b.ax * z
      b.y = h * 0.41 * (1 - z) + b.ay * z - h * 0.15 * Math.sin(u * Math.PI)
      b.r = unit * (0.039 + 0.091 * z)
      const color = { star: '#e175ff', gold: '#ffe640', fire: '#ff7330', normal: '#90faff' }[b.kind]
      models.put(b.kind === 'star' ? 'star' : 'ball', b.x, b.y, b.r, u * 5, u * 7, 10)
      for (let j = 1; j <= 5; j++)
        shine(
          g,
          b.x + (prev.x - b.x) * j * 0.52,
          b.y + (prev.y - b.y) * j * 0.52,
          b.r * (1.7 - j * 0.12),
          color + '33',
        )
      ring(g, b.x, b.y, b.r + 3, color, 4)
      if (u > 0.32 && hands.some((a) => sweep(a, prev, b) < b.r + unit * 0.094)) {
        const pts = kinds[b.kind] * (t < this.fever ? 2 : 1)
        this.award(b, pts, [color, '#fff', '#00ffdf'], 'SAVE +' + pts, 27)
        if (b.kind === 'star') {
          this.fever = t + 5
          sfx.fanfare()
        } else sfx.success()
        if (t - this.lastVoice > 2) {
          const l = langFor(this.mode, this.hits)
          this.say(l === 'en' ? 'Great save!' : 'ナイスセーブ！', l)
          this.lastVoice = t
        }
        return false
      }
      if (u > 1.12) {
        this.combo = 0
        this.misses++
        this.label(w / 2, h * 0.65, 'つぎ いこう！')
        return false
      }
      return true
    })
    return false
  }
}
