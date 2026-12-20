import { Run, rand, choose, clamp, swing, sweep, ring, stamp, type Stage } from './run'
import { langFor } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { burst } from '../lib/fx'

export function distance(timing: number, speed: number, fast: boolean) {
  const q = clamp(1 - Math.abs(timing) / (timing < 0 ? 0.26 : 0.18))
  return Math.round(35 + 105 * q ** 0.7 * (0.6 + 0.4 * clamp(speed / 1650)) + (fast ? 8 : 0))
}
export class Canyon extends Run {
  step: 'ready' | 'windup' | 'flight' | 'hit' | 'strike' = 'ready'
  idx = -1
  ax = 0
  ay = 0
  tArr = 0
  born = 0
  hrs = 0
  best = 0
  meters = 0
  flight = 1
  kind = 'normal'
  early = false
  celebrated = false
  get counter() {
    return Math.min(10, this.idx + 1) + ' / 10'
  }
  get progress() {
    return this.total / 10
  }
  get stars() {
    return this.hrs >= 3 ? 3 : this.hrs || this.hits >= 5 ? 2 : 1
  }
  play({ g, w, h, unit, models, hands }: Stage) {
    const t = this.time
    if (this.step === 'ready') {
      this.idx++
      if (this.idx === 10) return true
      this.ax = w * rand(0.27, 0.73)
      this.ay = h * rand(0.44, 0.7)
      this.kind = this.idx < 3 ? 'normal' : choose(['fast', 'normal', 'curve', 'gold'])
      this.flight = this.idx < 3 ? 1.65 : this.kind === 'fast' ? 0.84 : 1.18
      this.born = t
      this.tArr = t + 1.1 + this.flight
      this.step = 'windup'
      this.early = false
      this.celebrated = false
      this.prompt =
        this.kind === 'gold'
          ? 'きんの たま ×2'
          : this.kind === 'fast'
            ? 'はやい！'
            : this.kind === 'curve'
              ? 'まがるよ！'
              : 'かまえてね'
    }
    const age = t - this.born
    const wind = this.step === 'windup' ? Math.sin((age / 1.1) * Math.PI) : 0
    const r = unit * 0.1
    models.put('bearRed', w * 0.5, h * 0.35 - wind * r * 0.32, r, -wind * 0.32, -wind * 0.64, -480)
    models.put('baseball', w * 0.5 + r * (0.7 + 0.33 * wind), h * 0.35 - r * wind, r * 0.26, 0, 0, -310).visible =
      this.step === 'windup'
    if (this.step === 'windup' && age >= 1.1) {
      this.step = 'flight'
      this.prompt = 'わっかを みてね'
      sfx.tick()
    }
    if (this.step === 'flight' || this.step === 'windup') {
      const u = clamp(1 + (t - this.tArr) / this.flight)
      const delta = t - this.tArr
      const target = unit * 0.133
      g.setLineDash([7, 6])
      ring(g, this.ax, this.ay, target, '#fff', 4)
      g.setLineDash([])
      ring(g, this.ax, this.ay, target * (2.25 - 1.25 * u), delta >= -0.26 ? '#92ff74' : '#ffda35', 6)
      if (this.step === 'flight') {
        const x =
          w * 0.5 + (this.ax - w * 0.5) * u + (this.kind === 'curve' ? w * 0.22 * Math.sin(Math.PI * u) : 0)
        const y = h * 0.35 + (this.ay - h * 0.35) * u - h * 0.12 * Math.sin(u * Math.PI)
        const rad = unit * (0.026 + 0.067 * u * u)
        models.put('baseball', x, y, rad, u * 6, Math.sin(u * 5) * 0.4)
        if (this.kind !== 'normal') ring(g, x, y, rad + 2, this.kind === 'gold' ? '#ffe129' : '#ff6433', 5)
        const a = hands.find(
          (a) =>
            swing(a, this.frame?.body?.S ?? unit * 0.22) &&
            sweep(a, { x: this.ax, y: this.ay }, { x: this.ax, y: this.ay }) < target * 1.25,
        )
        if (a && delta < -0.26) this.early = true
        if (a && delta >= -0.26 && delta <= 0.18) {
          this.step = 'hit'
          this.born = t
          this.total++
          this.meters = distance(delta, a.speed, this.kind === 'fast')
          this.best = Math.max(this.best, this.meters)
          if (this.meters >= 100) this.hrs++
          this.award(
            { x, y },
            (this.meters + (this.meters >= 100 ? 50 : 0)) * (this.kind === 'gold' ? 2 : 1),
            ['#ffca22', '#fff', '#ff654d'],
            'カキーン！',
            29,
          )
          sfx.crack()
          sfx.drive()
          this.prompt = 'とんでいけ！'
          return false
        }
        if (delta > 0.18) {
          this.step = 'strike'
          this.born = t
          this.total++
          this.combo = 0
          this.misses++
          this.prompt = this.early ? 'ひきつけて！' : 'つぎも いこう！'
          sfx.retry()
        }
      }
    } else if (this.step === 'hit') {
      const u = clamp(age / 1.48),
        long = this.meters >= 100
      const x = this.ax + (w * 0.64 - this.ax) * u,
        y = this.ay + (h * 0.28 - this.ay) * u - h * 0.23 * Math.sin(u * Math.PI)
      models.put('baseball', x, y, unit * (0.088 - 0.07 * u), u * 7, 0, 120)
      g.beginPath()
      g.moveTo(this.ax, this.ay)
      g.quadraticCurveTo((x + this.ax) / 2, (this.ay + y) / 2 - h * 0.34 * u * u, x, y)
      g.strokeStyle = '#fff6ac'
      g.lineWidth = 5
      g.stroke()
      stamp(g, w / 2, h * 0.57, Math.round(this.meters * u) + ' m', unit * 0.11, '#fff26c')
      if (u === 1 && !this.celebrated) {
        this.celebrated = true
        this.prompt = long ? 'ホームラン！' : 'ナイス ヒット！'
        const l = langFor(this.mode, this.idx)
        this.say(this.meters + (l === 'en' ? ' meters!' : 'メートル！'), l)
        if (long) {
          for (const side of [0.24, 0.76])
            burst(this.particles, w * side, h * 0.29, ['#ff9e1b', '#ff4178', '#fff'], 46, 420)
          sfx.boom()
          sfx.cheer()
        }
      }
      if (age > 2.58) this.step = 'ready'
    } else if (age > 1.18) this.step = 'ready'
    return false
  }
}
