import type { Frame } from '../lib/useCameraPose'
import type { TrackedHand } from '../lib/handTrack'
import { burst, type Particle, type Floater } from '../lib/fx'
import { langFor, type MiniResult } from '../lib/mini'
import type { Word } from '../data/words'
import type { Mode } from '../data/stages'
import type { Lang } from '../data/actions'
import type { Theatre } from './toys'
import type { Park } from './scenery'
import { sfx } from '../lib/sfx'

export type Point = { x: number; y: number }
export type Hand = TrackedHand & { prev: Point }
export type Stage = {
  w: number
  h: number
  unit: number
  dt: number
  hands: Hand[]
  visualHands?: Hand[]
  g: CanvasRenderingContext2D
  models: Theatre
}
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
export const choose = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Closest approach of two moving objects during the same interval.
export function sweep(hand: Hand, from: Point, to: Point) {
  const x = hand.prev.x - from.x,
    y = hand.prev.y - from.y
  const dx = hand.x - to.x - x,
    dy = hand.y - to.y - y
  const t = clamp(-(x * dx + y * dy) / (dx * dx + dy * dy || 1))
  return Math.hypot(x + dx * t, y + dy * t)
}
export function swing(hand: Hand, S: number) {
  return hand.speed > Math.max(330, S * 2.4) && dist(hand, hand.prev) > Math.max(3, S * 0.032)
}
export function ring(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  weight = 4,
  progress = 1,
) {
  g.beginPath()
  g.arc(x, y, Math.max(1, r), -Math.PI / 2, Math.PI * (2 * progress - 0.5))
  g.strokeStyle = color
  g.lineWidth = weight
  g.stroke()
}
export function stamp(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  size: number,
  color = '#fff',
) {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '900 ' + size + 'px system-ui'
  g.lineWidth = Math.max(3, size * 0.21)
  g.strokeStyle = '#161534'
  g.lineJoin = 'round'
  g.strokeText(text, x, y)
  g.fillStyle = color
  g.fillText(text, x, y)
}
export function shine(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  const fill = g.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, c)
  fill.addColorStop(1, 'transparent')
  g.fillStyle = fill
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
}

export abstract class Run {
  phase: 'wait' | 'count' | 'play' | 'end' | 'done' = 'wait'
  frame: Frame | null = null
  time = 0
  score = 0
  hits = 0
  total = 0
  misses = 0
  combo = 0
  fever = 0
  duration = 60
  team = [0, 0]
  prompt = ''
  spoken = ''
  lang: Lang = 'ja'
  learned: MiniResult['learned'] = []
  particles: Particle[] = []
  floats: Floater[] = []
  say: (text: string, l: Lang) => void = () => {}
  constructor(
    public id: Park,
    public mode: Mode,
  ) {}
  get stars() {
    return this.score >= 850 ? 3 : this.score >= 300 ? 2 : 1
  }
  get progress() {
    return clamp(this.time / this.duration)
  }
  get counter() {
    return Math.ceil(Math.max(0, this.duration - this.time)) + 's'
  }
  start() {}
  stop() {}
  abstract play(stage: Stage): boolean
  word(w: Word, i: number) {
    const lang = langFor(this.mode, i)
    if (!this.learned.some((l) => l.lang === lang && l.word.id === w.id)) this.learned.push({ word: w, lang })
    return lang
  }
  label(x: number, y: number, text: string, color = '#4931a5', size = 25) {
    this.floats.push({ x, y, text, born: performance.now(), color, size })
  }
  award(p: Point, pts: number, colors: string[], text = '', count = 17) {
    this.hits++
    this.combo++
    this.score += pts
    burst(this.particles, p.x, p.y, colors, count, 290)
    this.label(p.x, p.y - 30, text || '+' + pts, '#2d2360', text ? 22 : 28)
  }
  end() {
    this.phase = 'end'
    sfx.clap()
  }
}
