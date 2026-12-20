import { FRUITS, SPECIAL_FRUITS, type Word } from '../data/words'
import { sfx } from '../lib/sfx'
import { Run, rand, sweep, swing, choose, shine, type Stage } from './run'
type Fruit = { x: number; y: number; vx: number; vy: number; r: number; word: Word; spin: number; cut: number }
const points: Record<string, number> = { grapes: 15, cherry: 15, strawberry: 12, golden: 50, starfruit: 100 }
const juice: Record<string, string> = {
  watermelon: '#fe375e',
  grapes: '#b15eff',
  lemon: '#ffff2a',
  banana: '#ffd72e',
  orange: '#ff903a',
}
export class Harvest extends Run {
  fruits: Fruit[] = []
  next = 0
  lastCut = -1
  lastSay = -3
  play({ models, g, w, h, unit, hands, dt }: Stage) {
    const t = this.time
    if (t >= 60) return true
    if (t >= this.next) {
      const count = t < this.fever ? 4 : t < 6 ? 1 : Math.random() < 0.55 ? 2 : 3
      for (let j = 0; j < count; j++) {
        const k = Math.random(),
          side = Math.random() < 0.5 ? -1 : 1,
          origin = this.total % 7
        let word = k < 0.03 ? SPECIAL_FRUITS[1] : k < 0.09 ? SPECIAL_FRUITS[0] : choose(FRUITS)
        if (import.meta.env?.DEV) {
          const dev = window as unknown as { __forceNext?: string }
          word = SPECIAL_FRUITS.find((f) => f.id === dev.__forceNext) ?? word
          dev.__forceNext = undefined
        }
        const x = (w * (j + 0.5)) / count
        const start = origin === 4 || origin === 5 ? (side === 1 ? -0.07 * w : w * 1.07) : x
        const y = origin === 6 ? -0.1 * h : origin === 4 || origin === 5 ? 0.72 * h : h * 1.12
        const speed = y < 0 ? 0.07 : y < h ? -0.93 : rand(-1.37, -1.58)
        this.fruits.push({
          x: start,
          y,
          vx: (w * rand(0.24, 0.76) - start) * 0.96,
          vy: speed * h,
          r: unit * rand(0.077, 0.11),
          word,
          spin: rand(-1, 1),
          cut: -1,
        })
        this.total++
      }
      this.next = t + (t < this.fever ? 0.66 : 1.34 - t * 0.009)
    }
    for (const f of this.fruits) {
      const before = { x: f.x, y: f.y }
      f.x += dt * f.vx
      f.vy += dt * h * 1.48
      f.y += dt * f.vy
      const id = f.word.id
      if (f.cut >= 0) {
        const a = t - f.cut
        for (const side of [-1, 1])
          models.put(
            'slice:' + id,
            f.x + side * a * unit * 0.43,
            f.y + a * a * unit * 0.6,
            f.r * 0.83,
            side * a * 5,
            side * (0.64 + a * 4),
          )
        continue
      }
      if (id === 'golden' || id === 'starfruit') shine(g, f.x, f.y, f.r * 1.8, '#fff86a88')
      models.put(id, f.x, f.y, f.r, t * f.spin * 1.5, 0.48 * Math.sin(t * 4 + f.spin))
      const S = this.frame?.body?.S ?? w * 0.24
      if (
        !hands.some(
          (a) => swing(a, S) && sweep(a, before, f) < f.r + 10 && Math.hypot(a.vx - f.vx, a.vy - f.vy) > S * 1.4,
        )
      )
        continue
      f.cut = t
      f.vy = -h * 0.19
      const link = t - this.lastCut < 0.26
      if (!link) this.combo = 0
      this.lastCut = t
      const special = SPECIAL_FRUITS.includes(f.word)
      const value = (points[id] ?? 10) * (t < this.fever ? 2 : 1) + (link ? 10 : 0)
      this.award(
        f,
        value,
        [juice[id] ?? '#ff4c64', '#ffdc73', '#fff'],
        link ? 'ダブル +' + value : '',
        special ? 36 : 19,
      )
      if (special) sfx.bigslice()
      else sfx.slice()
      if (id === 'starfruit') this.fever = t + 5
      const lang = this.word(f.word, this.hits - 1)
      if (t - this.lastSay > 1.2 || special) {
        this.say(lang === 'en' ? f.word.en : f.word.jaSay, lang)
        this.lastSay = t
      }
    }
    this.fruits = this.fruits.filter((f) => {
      if (f.cut >= 0) return t - f.cut < 0.64
      const keep = f.y < 1.2 * h && f.x > -0.3 * w && f.x < 1.3 * w
      if (!keep) this.misses++
      return keep
    })
    return false
  }
}
