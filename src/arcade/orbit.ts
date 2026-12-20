import { Run, clamp, ring, shine, stamp, sweep, type Stage } from './run'
import { chartFor, makeSong, SONGS } from '../lib/songs'
import type { Playable } from '../lib/music'
import type { Mode } from '../data/stages'
import { audioOut, sfx } from '../lib/sfx'

const pads = [
  [0.19, 0.36],
  [0.81, 0.36],
  [0.19, 0.67],
  [0.81, 0.67],
  [0.5, 0.27],
  [0.5, 0.57],
]
const beams = ['#ff66bb', '#24eaff', '#ff9742', '#44ffd3', '#f1ff55', '#cb8aff']
export function judgement(offset: number) {
  const ms = Math.abs(offset)
  return ms <= 0.12 ? 'perfect' : ms <= 0.22 ? 'great' : ms <= 0.32 ? 'good' : 'miss'
}
export class Orbit extends Run {
  def
  notes
  song: Playable | null = null
  counts = { perfect: 0, great: 0, good: 0, miss: 0 }
  constructor(mode: Mode, song?: string) {
    super('rhythm', mode)
    this.def = SONGS.find((s) => s.id === song) ?? SONGS[0]
    this.notes = chartFor(this.def).map((n) => ({ ...n, state: 'wait', target: { x: 0, y: 0 } }))
    this.total = this.notes.length
    this.duration = this.notes[this.notes.length - 1].t + 3
  }
  get stars() {
    return this.hits / this.total >= 0.9 ? 3 : this.hits / this.total >= 0.7 ? 2 : 1
  }
  start() {
    const out = audioOut()
    if (!out) return
    this.song = makeSong(this.def, out.ctx, out.out)
    this.duration = this.song.length
    this.song.play(0.25)
  }
  stop() {
    this.song?.stop()
    this.song = null
  }
  play({ models, g, w, h, unit, hands }: Stage) {
    const t = this.song?.now() ?? this.time
    this.time = t
    const beat = (t * this.def.bpm) / 60,
      pulse = 1 - (beat - Math.floor(beat)),
      r = unit * 0.087
    for (let i = 0; i < 6; i++) {
      const x = pads[i][0] * w,
        y = pads[i][1] * h,
        color = beams[i]
      const gradient = g.createLinearGradient(w * 0.5, h * 0.12, x, y)
      gradient.addColorStop(0, 'transparent')
      gradient.addColorStop(1, color + '54')
      g.beginPath()
      g.moveTo(w * 0.5, h * 0.13)
      g.lineTo(x - r, y)
      g.lineTo(x + r, y)
      g.fillStyle = gradient
      g.fill()
      shine(g, x, y, r * 1.6, color + '7f')
      ring(g, x, y, r, color, 6)
      ring(g, x, y, r * (1 + 0.3 * pulse), '#ffffff7c', 2)
    }
    if (t < this.notes[0].t - 1.4) stamp(g, w * 0.5, h * 0.47, 'リズムに のろう！', unit * 0.06)
    const used = new Set<string>()
    for (const n of this.notes) {
      const dt = t - n.t
      if (dt < -2.1 || n.state === 'miss' || n.state === 'hit') continue
      const [nx, ny] = pads[n.lane]
      const p = (n.target = { x: nx * w, y: ny * h })
      const u = clamp(1 + dt / 1.86)
      n.state = 'fly'
      if (dt > 0.32) {
        n.state = 'miss'
        this.misses++
        this.counts.miss++
        this.combo = 0
        continue
      }
      models.put(
        'star',
        w * 0.5 + (p.x - w * 0.5) * u,
        h * 0.11 + (p.y - h * 0.11) * u,
        r * (0.21 + 0.64 * u),
        Math.sin(t * 5) * 0.22,
        Math.sin(dt * 3) * 0.43,
      )
      const grade = judgement(dt)
      if (grade === 'miss') continue
      const hit = hands.find((hand) => !used.has(hand.id) && sweep(hand, p, p) < r * 1.32)
      if (!hit) continue
      used.add(hit.id)
      n.state = 'hit'
      this.counts[grade]++
      const pts = { perfect: 30, great: 20, good: 10 }[grade] * (1 + Math.min(3, Math.floor(this.combo / 10)))
      this.award(p, pts, [beams[n.lane], '#fff', '#ffff69'], grade.toUpperCase() + ' +' + pts)
      if (this.combo % 10 === 0) sfx.coin()
    }
    return t > this.duration + 0.4
  }
}
