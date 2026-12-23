import { Run, clamp, ring, shine, stamp, type Stage } from './run'
import { NUMBERS } from '../data/words'
import { fruitMusic } from './fruitMusic'
import { sfx } from '../lib/sfx'

type Shot = {
  time: number
  aim: number
  target: number
  made: boolean
  perfect: boolean
  hot: boolean
  resolved: boolean
}
export class Hoops extends Run {
  duration = 42
  private music?: ReturnType<typeof fruitMusic>
  start() {
    this.music = fruitMusic('court')
  }
  stop() {
    this.music?.stop()
  }
  private shot?: Shot
  private armed = false
  private last = -1
  private aim = 0
  private hoopPhase = 0
  private travel = 0
  get stars() {
    return this.hits >= 9 ? 3 : this.hits >= 3 ? 2 : 1
  }
  play({ g, models, h, w, unit: u, hands, dt }: Stage) {
    const t = this.time,
      b = this.frame?.body,
      hot = t >= 32
    const left = hands.find((a) => a.id === 'L'),
      right = hands.find((a) => a.id === 'R')
    const mid = w / 2,
      r = u * 0.133,
      ry = h * 0.385,
      low = h * 0.76
    // Pause the hoop during flight and resume from the same position.
    if (!this.shot && this.total >= 2) {
      this.hoopPhase += dt * (hot ? 1.6 : 1.04)
      this.travel += ((this.total < 5 ? 0.115 : 0.19) - this.travel) * (1 - Math.exp(-dt * 3))
    }
    const target = this.shot?.target ?? Math.sin(this.hoopPhase) * this.travel
    const hx = mid + target * u
    this.music?.tick(hot)
    if (hot) this.fever = this.duration
    let lift = 0
    if (!this.shot) {
      if (!left || !right || !b || !this.frame || Math.abs(left.x - right.x) > b.S * 1.65) {
        this.armed = false
        this.prompt = 'むねの まえに りょうてを そろえよう'
      } else {
        const S = b.S
        const height = (b.cy - Math.max(left.y, right.y)) / S
        lift = clamp((height + 0.34) / 0.65)
        const aim = clamp((((left.x + right.x) / 2 - b.cx) / S) * 0.38, -0.33, 0.33)
        this.aim += (aim - this.aim) * (1 - Math.exp(-dt * 21))
        if (this.frame.now !== this.last) {
          this.last = this.frame.now
          if (Math.min(left.y, right.y) > b.cy + 0.04 * S) this.armed = true
          if (this.armed && height > 0.23 && t < this.duration) {
            const error = Math.abs(this.aim - target)
            this.shot = {
              time: t,
              aim: this.aim,
              target,
              made: error < 0.124,
              perfect: error < 0.048,
              resolved: false,
              hot,
            }
            this.total++
            this.armed = false
            if (this.phase === 'play') sfx.drive()
          }
        }
        this.prompt = this.armed ? 'ねらって りょうてを うえに！' : 'りょうてを さげてね'
      }
    }
    const shot = this.shot,
      age = shot ? t - shot.time : 0
    const aligned = Math.abs(this.aim - target) < 0.124
    const tint = aligned ? (hot ? '#ffe84b' : '#50ffed') : '#fff'
    if (!shot && this.armed && !aligned) this.prompt = this.aim < target ? 'すこし みぎに →' : '← すこし ひだりに'
    const net = shot?.made ? Math.max(0, 1 - Math.abs(age - 0.78) * 6) : 0
    g.save()
    g.translate(hx, ry)
    g.scale(r, r)
    g.lineJoin = 'round'
    g.fillStyle = shot ? '#18194730' : '#181947be'
    g.strokeStyle = tint
    g.lineWidth = 0.09
    g.fillRect(-1.65, -1.49, 3.3, 1.86)
    g.strokeRect(-1.65, -1.49, 3.3, 1.86)
    g.lineWidth = 0.055
    g.strokeStyle = '#ffffffbb'
    g.strokeRect(-0.64, -0.9, 1.28, 0.83)
    g.strokeStyle = '#fff8de'
    g.lineWidth = 0.031
    for (let i = -4; i <= 4; i++) {
      for (const k of [-1, 1]) {
        g.beginPath()
        g.moveTo(i * 0.23, 0)
        g.lineTo(i * 0.185 + k * 0.16, 0.47)
        g.lineTo(i * 0.14, 0.89 + net * 0.45)
        g.stroke()
      }
    }
    g.beginPath()
    g.ellipse(0, 0, 1, 0.19, 0, 0, 7)
    g.lineWidth = 0.14
    g.strokeStyle = '#ff5218'
    g.stroke()
    g.restore()
    let x = mid + this.aim * u,
      y = low - lift * u * 0.12,
      size = u * 0.117
    if (shot) {
      this.prompt = ''
      const q = clamp(age / 0.72, 0, 1.6)
      x = mid + shot.aim * u
      y = low - 0.12 * u + (ry - low + 0.12 * u) * q - u * 0.32 * q * (1 - q)
      size = u * (0.117 - 0.056 * clamp(q))
      if (q >= 1) {
        if (!shot.resolved) {
          shot.resolved = true
          if (shot.made) {
            const points = (shot.perfect ? 30 : 20) * (shot.hot ? 2 : 1)
            this.award({ x: hx, y: ry }, points, ['#ffe74e', '#fff', '#5bfad0', '#ff7c33'])
            const n = NUMBERS[(this.hits - 1) % 6],
              lang = this.word(n, this.hits - 1)
            if (this.phase === 'play') {
              sfx.net()
              this.say(lang === 'en' ? n.en : n.jaSay, lang)
            }
          } else {
            this.combo = 0
            this.misses++
            if (this.phase === 'play') sfx.tap()
          }
        }
        const d = q - 1
        if (shot.made) {
          x += (hx - x) * clamp(d * 6)
          ring(g, hx, ry, r * (1 + d * 2), '#fff6a6', Math.max(1, 6 - d * 10))
        } else {
          x += Math.sign(x - hx) * d * u * 0.34
          y = ry + u * (1.6 * d * d - 0.62 * d)
        }
        stamp(
          g,
          mid,
          h * 0.6,
          shot.made ? (shot.perfect ? 'PERFECT!' : 'GOAL!') : 'おしい！',
          u * 0.074,
          '#ffeb63',
        )
      }
      if (age >= 1.15) this.shot = undefined
    } else {
      if (this.armed)
        for (let i = 0; i < 10; i++) {
          const q = (i + ((t * 3) % 1)) / 10
          ring(g, x, y + (ry - y) * q - u * 0.32 * q * (1 - q), u * 0.005, tint, 3)
        }
      for (const k of [-1, 1])
        ring(g, x + k * size * 0.88, y + size * 0.5, size * 0.29, k < 0 ? '#ff92b0' : '#67ecff', 5)
    }
    if (!shot || age < 1.1) {
      models.put((shot?.hot ?? hot) ? 'fireball' : 'basketball', x, y, size, -age * 5, age * 2, 500)
      if (hot) shine(g, x, y, size * 1.65, '#ffe44060')
    }
    stamp(
      g,
      mid,
      h * 0.14,
      this.combo >= 2 ? this.combo + ' COMBO' : this.hits + ' / ' + this.total,
      u * 0.051,
      '#fff49b',
    )
    return t >= this.duration && !this.shot
  }
}
