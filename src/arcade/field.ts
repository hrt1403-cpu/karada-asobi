import { Run, clamp, sweep, shine, ring, type Stage } from './run'
import { COLORS, FRUITS, DIRECTIONS, NUMBERS, type Word } from '../data/words'
import { sfx } from '../lib/sfx'
import type { Frame } from '../lib/useCameraPose'

export function kneeLift(f: Frame | null) {
  const p = f?.pts
  if (!p || !f?.body || ![23, 24, 25, 26].every((i) => p[i]?.v > 0.58)) return null
  const S = f.body.S
  const left = p[25].y - p[23].y,
    right = p[26].y - p[24].y
  return Math.abs(left - right) / S
}
export function steer(f: Frame | null, ski: boolean) {
  const b = f?.body,
    p = f?.pts
  if (!b || !f) return null
  if (!ski) return clamp(0.5 + (b.cx - f.cw * 0.5) / Math.max(1, b.S * 1.65), 0.1, 0.9)
  if (!p || !p[11] || !p[12]) return null
  const a = p[11],
    c = p[12]
  return clamp(0.5 + (((c.y - a.y) * Math.sign(c.x - a.x)) / b.S) * 1.85, 0.1, 0.9)
}
const colors = ['#ff5795', '#82fff3', '#fff6a2', '#fff']
type Balloon = { x: number; y: number; color: Word; phase: number }
export class Field extends Run {
  duration = 40
  lane = 0.5
  index = 0
  born = 0
  armed = false
  rest = 0
  shot = -1
  balloons: Balloon[] = []
  next = 0
  lastVoice = -3
  get stars() {
    return this.hits >= 10 ? 3 : this.hits >= 4 ? 2 : 1
  }
  private win(x: number, y: number, word: Word) {
    this.total++
    this.award({ x, y }, 20, colors, '', 22)
    const l = this.word(word, this.hits - 1)
    if (this.time - this.lastVoice > 1.3) {
      this.say(l === 'en' ? word.en : word.jaSay, l)
      this.lastVoice = this.time
    }
    sfx.coin()
  }
  play(stage: Stage) {
    if (this.time >= this.duration) return true
    if (this.id === 'kick') this.kick(stage)
    else if (this.id === 'pop') this.pop(stage)
    else this.collect(stage, this.id === 'ski')
    return false
  }
  private kick({ g, w, h, models, unit: S, dt }: Stage) {
    const lift = kneeLift(this.frame)
    const t = this.time
    if (lift === null) {
      this.armed = false
      this.rest = 0
    } else if (lift < 0.13) {
      this.rest += dt
      if (this.rest > 0.16) this.armed = true
    } else this.rest = 0
    const x = w * 0.5,
      y = h * 0.33,
      gw = Math.min(w * 0.74, S * 0.95),
      gh = S * 0.28
    g.save()
    g.translate(x - gw / 2, y - gh / 2)
    g.fillStyle = '#09336780'
    g.fillRect(0, 0, gw, gh)
    g.strokeStyle = '#ffffff77'
    g.lineWidth = 1.8
    g.beginPath()
    for (let i = 0; i <= 16; i++) {
      g.moveTo((gw * i) / 16, 0)
      g.lineTo((gw * i) / 16, gh)
    }
    for (let i = 0; i <= 6; i++) {
      g.moveTo(0, (gh * i) / 6)
      g.lineTo(gw, (gh * i) / 6)
    }
    g.stroke()
    g.strokeStyle = 'white'
    g.lineWidth = S * 0.022
    g.strokeRect(0, 0, gw, gh)
    g.restore()
    if (this.shot < 0 && this.armed && lift !== null && lift > 0.26) {
      this.shot = t
      this.armed = false
      sfx.tick()
    }
    const u = this.shot < 0 ? 0 : clamp((t - this.shot) / 0.56)
    this.prompt =
      lift === null
        ? 'ひざを みせてね'
        : u === 1
          ? 'ゴール！'
          : this.armed
            ? 'ひざを あげよう！'
            : 'あしを おろしてね'
    const bx = x + gw * 0.27 * Math.sin(this.index * 4 + 1) * u,
      by = h * 0.74 + (y - h * 0.74) * u - Math.sin(u * Math.PI) * S * 0.23
    for (const side of [-1, 1]) {
      const sideX = x + side * gw * 0.45
      models.put(
        side === 1 ? 'bear' : 'bearRed',
        sideX,
        y + gh * 0.6 + Math.sin(t * 5) * S * 0.012,
        S * 0.059,
        side * 0.13,
        0,
        -310,
      )
    }
    if (!u) ring(g, x, h * 0.74, S * (0.155 + 0.012 * Math.sin(t * 6)), '#fff49a', 6)
    else shine(g, bx, by, S * 0.23, '#fff295cf')
    models.put('ball', bx, by, S * (0.123 - 0.06 * u), u * 8, u * 5)
    if (u === 1 && this.index === this.hits) {
      this.win(bx, by, NUMBERS[this.index % 6])
      sfx.success()
    }
    if (this.shot >= 0 && t - this.shot > 1.15) {
      this.index++
      this.shot = -1
      this.armed = false
      this.rest = 0
    }
  }
  private collect({ g, w, h, models, unit: S, dt }: Stage, ski: boolean) {
    const input = steer(this.frame, ski)
    if (input !== null) this.lane += (input - this.lane) * (1 - Math.exp(-16 * dt))
    const t = this.time,
      span = this.index === 0 ? 3.05 : 2.18
    const u = clamp((t - this.born) / span)
    const goal = [0.77, 0.23, 0.5, 0.23, 0.77, 0.5][this.index % 6]
    const x = w * this.lane,
      y = h * 0.77
    const tx = w * (ski ? 0.5 + (goal - 0.5) * u : goal)
    const ty = ski ? h * (0.45 + 0.32 * u * u) : h * (0.075 + 0.68 * u)
    const word = ski ? DIRECTIONS[goal < 0.4 ? 0 : goal > 0.6 ? 1 : 4] : FRUITS[(this.index * 5) % FRUITS.length]
    this.prompt = input === null ? 'かたを みせてね' : ski ? 'ほしの ほうへ！' : 'かごで キャッチ！'
    if (ski) {
      for (let i = 0; i < 42; i++) {
        const v = (t * 0.48 + i * 0.73) % 1
        g.fillStyle = '#fff'
        g.beginPath()
        g.arc(w * ((i * 0.618) % 1), v * h, 1 + v * 3, 0, 7)
        g.fill()
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const v = (t * 0.53 + i / 5) % 1
          const px = w * (0.5 + side * (0.08 + 0.44 * v)),
            py = h * (0.46 + 0.55 * v * v)
          g.fillStyle = i % 2 ? '#ff4875' : '#484dec'
          g.fillRect(px, py - S * 0.13 * v, 5, S * 0.13 * v)
          g.fillRect(px, py - S * 0.13 * v, side * S * 0.09 * v, S * 0.055 * v)
        }
        models.put('skiBoard', x + side * S * 0.053, y + S * 0.083, S * 0.092, side * 0.13)
      }
      g.save()
      g.globalCompositeOperation = 'lighter'
      shine(g, tx, ty, S * 0.15, '#ffd34799')
      g.restore()
    } else models.put('basket', x, y, S * 0.108)
    models.put('bearRed', x, y - S * (ski ? 0.04 : 0.16), S * 0.085, clamp(0.5 - this.lane, -0.3, 0.3), 0, -150)
    models.put(
      ski ? 'star' : word.id,
      tx,
      ty,
      S * (ski ? 0.034 + 0.052 * u : 0.084),
      Math.sin(t * 4) * 0.21,
      ski ? Math.sin(t * 3) * 0.35 : t * 1.4,
      120,
    )
    if (u >= 0.88 && input !== null && Math.abs(this.lane - goal) < 0.165) {
      this.win(tx, ty, word)
      this.index++
      this.born = t
    } else if (u >= 1) {
      this.index++
      this.total++
      this.born = t
      this.combo = 0
      this.misses++
      this.label(w / 2, h * 0.52, 'つぎ いこう！')
    }
  }
  private pop({ g, w, h, hands, unit: S, dt }: Stage) {
    const t = this.time,
      r = S * 0.108
    this.prompt = 'ふうせんに タッチ！'
    if (t >= this.next) {
      this.balloons.push({
        x: w * [0.5, 0.22, 0.79, 0.36, 0.65][this.index % 5],
        y: h + r,
        color: COLORS[this.index % 6],
        phase: this.index++,
      })
      this.next = t + 0.83
    }
    this.balloons = this.balloons.filter((b) => {
      const p = { x: b.x, y: b.y }
      b.y -= h * 0.203 * dt
      b.x += Math.cos(t * 3 + b.phase) * S * 0.06 * dt
      if (b.y < -r * 1.5) {
        this.total++
        return false
      }
      g.beginPath()
      g.moveTo(b.x, b.y + r)
      g.quadraticCurveTo(b.x - r * 0.6, b.y + r * 1.5, b.x, b.y + 2 * r)
      g.strokeStyle = 'white'
      g.lineWidth = 2
      g.stroke()
      const fill = g.createRadialGradient(b.x - r * 0.32, b.y - r * 0.54, 0, b.x, b.y, r * 1.18)
      fill.addColorStop(0, 'white')
      fill.addColorStop(0.32, b.color.color!)
      fill.addColorStop(0.85, b.color.color!)
      fill.addColorStop(1, '#602261')
      g.fillStyle = fill
      g.beginPath()
      g.ellipse(b.x, b.y, r, r * 1.16, 0, 0, 7)
      g.fill()
      g.stroke()
      g.save()
      g.translate(b.x, b.y + r * 0.16)
      g.fillStyle = '#251639'
      for (const side of [-1, 1]) {
        g.beginPath()
        g.ellipse(side * r * 0.35, 0, r * 0.092, r * 0.15, 0, 0, 7)
        g.fill()
      }
      g.strokeStyle = '#251639'
      g.lineWidth = r * 0.065
      g.lineCap = 'round'
      g.beginPath()
      g.arc(0, r * 0.04, r * 0.17, 0.26, Math.PI - 0.26)
      g.stroke()
      g.restore()
      if (b.y < h - r * 0.4 && hands.some((a) => sweep(a, p, b) < r * 1.25)) {
        this.win(b.x, b.y, b.color)
        sfx.pop()
        return false
      }
      return true
    })
  }
}
