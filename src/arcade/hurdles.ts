import { Run, clamp, stamp, shine, type Stage } from './run'
import { Takeoff } from '../lib/jump'
import { NUMBERS } from '../data/words'
import { fruitMusic } from './fruitMusic'
import { sfx } from '../lib/sfx'
import type { Mode } from '../data/stages'

const times = [2.8, 6.2, 9.6, 13, 16.1, 19.2, 22.3, 25.4, 28.2, 31, 33.8, 36.6]
const colors = ['#ff477d', '#17c8ff']
export class Hurdles extends Run {
  private music?: ReturnType<typeof fruitMusic>
  start() {
    this.music = fruitMusic()
  }
  stop() {
    this.music?.stop()
    this.music = undefined
  }
  duration = 38
  demo = false
  private gates = 0
  private cue = -1
  private lanes: Takeoff[]
  private jumped = [-5, -5]
  private won = [false, false]
  private lost = 0
  private ready = false
  constructor(id: 'jump', mode: Mode, duo = false) {
    super(id, mode)
    this.lanes = duo ? [new Takeoff(), new Takeoff()] : [new Takeoff()]
  }
  get stars() {
    return this.hits >= 9 * this.lanes.length ? 3 : this.hits >= 4 * this.lanes.length ? 2 : 1
  }
  play({ g, w, h, unit, models, dt }: Stage) {
    const players = this.lanes.length,
      f = this.frame
    const visible = f?.jumpers?.length === players && f.jumpers.every(Boolean)
    if (!visible) {
      this.lost += dt
      if (this.lost > 0.25 || !this.ready) {
        this.time = Math.max(0, this.time - dt)
        this.prompt = players === 2 ? 'ふたりの あしまで うつそう' : 'あしまで うつそう'
        this.lanes.forEach((l) => l.sample(null, 0))
        this.ready = false
        return false
      }
    } else {
      this.lost = 0
      this.ready = true
    }
    const t = this.time,
      due = times[this.gates] ?? Infinity,
      delta = due - t
    this.music?.tick(this.gates >= 8)
    const active = delta <= 0.72 && delta >= -0.34
    if (active && this.cue !== this.gates) {
      this.cue = this.gates
      sfx.tick()
    }
    this.prompt = !isFinite(due) ? 'ゴール！' : active ? 'ジャンプ！' : delta < 1.45 ? 'ようい…' : ''
    const base = h * 0.89
    const scale = clamp(1 - delta / 2.35, 0, 1.2) ** 2
    const width = (q: number) => w * (0.26 + q * 0.72)
    const Y = (q: number) => h * (0.67 + q * 0.23)
    const X = (lane: number, q: number) => w * 0.5 + width(q) * (lane / players - 0.5)
    g.save()
    function poly(fill: string, ...points: number[]) {
      g.beginPath()
      for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
      g.closePath()
      g.fillStyle = fill
      g.fill()
    }
    for (let i = 0; i < players; i++) {
      poly(
        i ? '#1673dedb' : '#ed513ad9',
        X(i, 0),
        Y(0),
        X(i + 1, 0),
        Y(0),
        X(i + 1, 1.6),
        Y(1.6),
        X(i, 1.6),
        Y(1.6),
      )
      for (let m = 0; m < 7; m++) {
        const q = (((m + t * 3) % 7) / 7) ** 2 * 1.6
        g.fillStyle = '#ffffff47'
        g.fillRect(X(i, q), Y(q), width(q) / players, 1 + q * 3)
      }
      const cx = ((i + 0.5) * w) / players,
        R = Math.min(unit * 0.104, (w / players) * 0.16)
      const jump = this.lanes[i].sample(f?.jumpers?.[i] ?? null, f?.now ?? 0)
      if (jump) {
        this.jumped[i] = t
        sfx.drive()
      }
      if (this.demo) {
        const lift = Math.max(0, 0.88 - (f?.jumpers?.[0]?.left ?? 0.88))
        models.put('hop', cx, h * 0.67 - R * 0.98 - lift * h * 1.75, R, 0, Math.sin(4 * t) * 0.16)
      }
      if (active && !this.won[i] && this.jumped[i] >= due - 0.72) {
        this.won[i] = true
        const pts = 30 + Math.min(5, this.counts[i]) * 5
        this.team[i] += pts
        this.award(
          { x: cx, y: h * 0.55 },
          pts,
          [colors[i], '#fff66a', '#ffffff', '#6affbf'],
          'ナイス！ +' + pts,
          30,
        )
        sfx.sparkle()
        const word = NUMBERS[(++this.counts[i] - 1) % 6],
          lang = this.word(word, this.gates)
        if (!this.demo && this.won.filter(Boolean).length === 1)
          this.say(lang === 'en' ? word.en : word.jaSay, lang)
      }
      if (this.won[i]) {
        shine(g, cx, base, unit * 0.21, '#ffec5299')
        stamp(g, cx, base, '★', R, '#ffec4c')
      }
    }
    for (let i = 0; i <= players; i++)
      poly('#fffad8', X(i, 0) - 1, Y(0), X(i, 0) + 1, Y(0), X(i, 1.6) + 6, Y(1.6), X(i, 1.6) - 6, Y(1.6))
    if (delta <= 2.35 && delta > -0.35) {
      const y = Y(scale),
        size = unit * (0.035 + 0.09 * scale)
      for (let i = 0; i < players; i++) {
        const x = X(i, scale),
          span = width(scale) / players,
          c = x + span * 0.5
        if (this.won[i]) continue
        const bar = y - size,
          thick = size * 0.35
        if (active) shine(g, c, bar, size * 1.8, '#ffe446bb')
        for (const p of [x + span * 0.08, x + span * 0.92]) {
          g.fillStyle = '#223355'
          g.fillRect(p - thick * 0.24, bar, thick * 0.48, size)
          g.fillStyle = '#151d42'
          g.fillRect(p - thick * 0.9, y - thick * 0.2, thick * 1.8, thick * 0.28)
        }
        const l = x + span * 0.04,
          len = span * 0.92
        g.fillStyle = '#421a42'
        g.fillRect(l, bar, len, thick * 1.22)
        g.fillStyle = active ? '#ffea31' : '#fff'
        g.fillRect(l, bar, len, thick)
        for (let k = 0; k < 6; k++) {
          const a = l + (len * k) / 6,
            b = len / 6
          poly(
            active ? '#ff7c00' : colors[i],
            a,
            bar + thick,
            a + b * 0.28,
            bar,
            a + b * 0.8,
            bar,
            a + b * 0.52,
            bar + thick,
          )
        }
        g.fillStyle = '#ffffffaa'
        g.fillRect(l, bar, len, thick * 0.18)
        if (active) stamp(g, c, bar - size * 0.46, '↑', size * 0.92, '#fff767')
      }
    }
    stamp(g, w * 0.12, h * 0.95, Math.min(12, this.gates + 1) + ' / 12', Math.max(14, unit * 0.039))
    g.restore()
    if (delta < -0.34) {
      this.total += players
      const missed = players - this.won.filter(Boolean).length
      this.misses += missed
      if (missed === players) {
        this.combo = 0
        this.label(w / 2, h * 0.56, 'つぎも いこう！', '#302577', 22)
      }
      this.won.fill(false)
      this.gates++
    }
    return t >= this.duration
  }
  private counts = [0, 0]
}
