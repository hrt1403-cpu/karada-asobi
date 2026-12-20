import { COLORS, type Word } from '../data/words'
import { sfx } from '../lib/sfx'
import { Run, choose, rand, ring, sweep, type Stage } from './run'
type Kind = 'normal' | 'small' | 'big' | 'gold' | 'rainbow'
type Orb = {
  x: number
  y: number
  r: number
  born: number
  vy: number
  phase: number
  wob: number
  kind: Kind
  color: Word
  state: 'up' | 'pop'
}

function pearl(g: CanvasRenderingContext2D, b: Orb, t: number) {
  const { x, y, r, kind } = b
  const gold = kind === 'gold',
    rainbow = kind === 'rainbow'
  const c = gold ? '#ffa100' : rainbow ? '#df58ff' : b.color.color!
  g.save()
  g.translate(x, y)
  g.scale(1 + 0.032 * Math.sin(t * 5 + b.phase), 1)
  const f = g.createRadialGradient(-r * 0.21, -r * 0.25, r * 0.04, 0, 0, r)
  f.addColorStop(0, '#ffffff99')
  f.addColorStop(0.28, c + '66')
  f.addColorStop(0.78, c + 'df')
  f.addColorStop(1, '#ffefff')
  g.fillStyle = f
  g.beginPath()
  g.arc(0, 0, r, 0, 7)
  g.fill()
  ring(g, 0, 0, r, '#ffffffcc', 2)
  if (rainbow)
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6)
      ring(g, 0, 0, r * 0.83, 'hsl(' + i * 30 + ',96%,68%)', r * 0.17, 1 / 12)
    }
  g.rotate(-0.62)
  g.fillStyle = 'white'
  g.beginPath()
  g.ellipse(0, -r * 0.68, r * 0.31, r * 0.105, 0, 0, 7)
  g.fill()
  g.beginPath()
  g.arc(-0.48 * r, -0.44 * r, r * 0.09, 0, 7)
  g.fill()
  if (gold || rainbow || kind === 'big') {
    g.rotate(0.62)
    g.font = '900 ' + r + 'px system-ui'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(kind === 'big' ? '×6' : '★', 0, 0)
  }
  g.restore()
}

export class Lagoon extends Run {
  bubbles: Orb[] = []
  next = 0
  missionAt = 6
  missionEnd = 0
  mission?: Word
  lastPop = -2
  lastVoice = -2
  play({ w, h, g, dt, unit, hands }: Stage) {
    const t = this.time
    if (t >= 60) return true
    const spawn = (kind: Kind, x = rand(0.13, 0.87) * w, y = h + 30) => {
      const color = this.mission && Math.random() < 0.45 ? this.mission : choose(COLORS.slice(0, 6))
      this.bubbles.push({
        x,
        y,
        r: unit * (kind === 'big' ? 0.151 : kind === 'small' ? 0.056 : 0.092),
        born: t,
        phase: rand(0, 6),
        wob: rand(9, 21),
        vy: h * rand(0.12, 0.21) * (1 + t / 175),
        kind,
        color,
        state: 'up',
      })
      this.total++
    }
    if (t >= this.missionAt) {
      this.mission = choose(COLORS.slice(0, 6))
      this.missionAt = t + 11
      this.missionEnd = t + 7
      const l = this.word(this.mission, this.hits)
      this.prompt = (l === 'en' ? this.mission.en.toUpperCase() : this.mission.ja) + '  ×3'
      this.say(l === 'en' ? 'Pop ' + this.mission.en + ' bubbles!' : this.mission.jaSay + 'の あわを わってね', l)
      this.lastVoice = t
    }
    if (t > this.missionEnd) {
      this.mission = undefined
      this.prompt = ''
    }
    if (t >= this.next) {
      let forced: Kind | undefined
      if (import.meta.env?.DEV) {
        const dev = window as unknown as { __forceNext?: Kind }
        forced = dev.__forceNext
        dev.__forceNext = undefined
      }
      const n = Math.random()
      spawn(forced ?? (n < 0.04 ? 'rainbow' : n < 0.13 ? 'gold' : n < 0.23 ? 'big' : 'normal'))
      if (t < this.fever) {
        spawn('small')
        spawn('small')
      }
      this.next = t + (t < this.fever ? 0.32 : 0.72 - t * 0.005)
    }
    for (const b of [...this.bubbles]) {
      const prev = { x: b.x, y: b.y }
      b.y -= b.vy * dt
      b.x += Math.cos((t - b.born) * 2 + b.phase) * b.wob * dt
      if (b.y < -b.r) {
        b.state = 'pop'
        continue
      }
      pearl(g, b, t)
      const bonus = this.mission === b.color && ['small', 'normal'].includes(b.kind)
      if (bonus) ring(g, b.x, b.y, b.r + 6, '#fff575', 3)
      const match = hands.find((a) => sweep(a, prev, b) < b.r * 1.05 + 10)
      if (!match || b.y > h - b.r * 0.3) continue
      b.state = 'pop'
      if (t - this.lastPop > 0.9) this.combo = 0
      this.lastPop = t
      const points =
        { normal: 10, small: 5, gold: 50, rainbow: 100, big: 20 }[b.kind] *
          (bonus ? 3 : 1) *
          (t < this.fever ? 2 : 1) +
        (this.combo >= 4 ? 5 : 0)
      this.team[match.id.startsWith('2') ? 1 : 0] += points
      this.award(b, points, ['#ffffff', '#79ffff', b.color.color!], '', 11)
      sfx.pop()
      if (b.kind === 'big')
        for (let k = 0; k < 6; k++)
          spawn('small', b.x + Math.cos(k * 1.047) * b.r, b.y + Math.sin(k * 1.047) * b.r)
      if (b.kind === 'rainbow') {
        this.fever = t + 5
        sfx.fanfare()
      }
      if (['normal', 'small'].includes(b.kind)) {
        const l = this.word(b.color, this.hits)
        if (t - this.lastVoice > 1.4) {
          this.lastVoice = t
          this.say(l === 'en' ? b.color.en : b.color.jaSay, l)
        }
      }
    }
    this.bubbles = this.bubbles.filter((b) => b.state === 'up')
    return false
  }
}
