import { COLORS, NUMBERS, SHAPES, touchPrompt, type Word } from '../data/words'
import { shuffle } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { Run, ring, clamp, dist, type Stage } from './run'

function badge(g: CanvasRenderingContext2D, x: number, y: number, w: Word, r: number) {
  g.save()
  g.translate(x, y)
  g.fillStyle = '#271747'
  g.beginPath()
  g.roundRect(-r, -r * 0.77, r * 2, r * 1.66, 12)
  g.fill()
  g.fillStyle = '#fff7da'
  g.beginPath()
  g.roundRect(-r, -r * 0.84, r * 2, r * 1.57, 12)
  g.fill()
  g.scale(r * 0.58, r * 0.58)
  g.fillStyle = w.color || '#693bda'
  g.strokeStyle = '#321751'
  g.lineWidth = 0.065
  g.beginPath()
  if (w.n) {
    g.font = '900 1.9px system-ui'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(w.n), 0, 0)
  } else if (w.id === 'square') g.rect(-0.85, -0.85, 1.7, 1.7)
  else if (w.id === 'heart') {
    g.moveTo(0, 0.95)
    g.bezierCurveTo(-2, -0.35, -0.65, -1.5, 0, -0.55)
    g.bezierCurveTo(0.65, -1.5, 2, -0.35, 0, 0.95)
  } else if (w.id === 'triangle' || w.id === 'star') {
    const star = w.id === 'star',
      n = star ? 10 : 3
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        r = star && i % 2 ? 0.49 : 1.12
      g.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
    }
    g.closePath()
  } else g.arc(0, 0, 1, 0, 7)
  if (!w.n) {
    g.fill()
    g.stroke()
  }
  g.restore()
}

export class Garden extends Run {
  choices: { x: number; y: number; word: Word; hold: number }[] = []
  target = 0
  born = 0
  rest = 0
  guard = 0
  hinted = false
  get counter() {
    return Math.min(12, this.hits + 1) + ' / 12'
  }
  get progress() {
    return this.hits / 12
  }
  get stars() {
    return this.misses === 0 ? 3 : this.misses <= 4 ? 2 : 1
  }
  private next() {
    const words = shuffle([COLORS, NUMBERS, SHAPES][this.hits % 3]).slice(0, 3)
    this.choices = words.map((word) => ({ word, x: 0, y: 0, hold: 0 }))
    this.target = Math.floor(Math.random() * 3)
    const w = words[this.target],
      l = this.word(w, this.hits),
      q = touchPrompt(w, l)
    this.prompt = q.show
    this.spoken = q.say
    this.lang = l
    this.say(q.say, l)
    this.born = this.time
    this.hinted = false
    this.total++
  }
  play({ g, models, w, h, hands, dt, unit }: Stage) {
    if (this.rest && this.time >= this.rest) {
      if (this.hits >= 12) return true
      this.choices = []
      this.rest = 0
    }
    if (!this.choices.length) this.next()
    const age = this.time - this.born,
      r = unit * 0.121,
      up = clamp(age * 3)
    if (age > 5 && !this.hinted && !this.rest) {
      this.hinted = true
      this.say(this.spoken, this.lang)
    }
    this.choices.forEach((item, i) => {
      const x = (item.x = w * (0.5 + (i - 1) * 0.305)),
        y = (item.y = h * (i === 1 ? 0.62 : 0.41))
      const win = this.rest && i === this.target
      const lift = win ? Math.sin(((this.rest - this.time) * Math.PI) / 0.92) * r * 0.84 : 0
      const top = y + r * 0.91 - lift + (1 - up) * r * 1.4
      models.put('mole', x, top - r * 0.94, r * up, Math.sin(this.time * 4 + i) * 0.085, Math.sin(age + i) * 0.15)
      badge(g, x, top, item.word, r * 0.95)
      if (this.rest || age < 0.36) return
      const close = hands.some((a) => Math.min(dist(a, item), Math.hypot(x - a.x, top - a.y)) < r * 1.4)
      item.hold = close ? item.hold + dt : 0
      if (item.hold || (this.hinted && i === this.target))
        ring(g, x, y, r * 1.29, '#ffef57', 6, item.hold ? clamp(item.hold / 0.17) : 1)
      if (item.hold < 0.17 || this.time < this.guard) return
      if (i === this.target) {
        this.award(item, 10 + (age < 3 ? 5 : 0) + (this.combo >= 2 ? 5 : 0), ['#ffee53', '#fff', '#ff609b'])
        this.prompt = 'せいかい！'
        this.rest = this.time + 0.92
        sfx.success()
      } else {
        this.combo = 0
        this.guard = this.time + 1.5
        this.misses++
        this.hinted = true
        this.label(x, y, 'こっちかな？')
        sfx.retry()
        this.say(this.spoken, this.lang)
      }
    })
    return false
  }
}
