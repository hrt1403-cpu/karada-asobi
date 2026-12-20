import { Run, clamp, stamp, type Stage } from './run'
import { sfx } from '../lib/sfx'
import type { Frame } from '../lib/useCameraPose'
import { burst } from '../lib/fx'

type Points = NonNullable<Frame['pts']>
const core = [11, 12, 23, 24, 25, 26]
const watched = [0, ...core, 13, 14, 15, 16, 27, 28]
// Normalize by shoulder width so small steps work at different camera distances.
function liftedFoot(p: Points, S: number) {
  const d = (p[25].y - p[23].y - (p[26].y - p[24].y)) / S
  return Math.abs(d) > 0.08 ? Math.sign(d) : 0
}

export class Daruma extends Run {
  steps = 0
  goal = 16
  outcome: 'out' | 'win' | undefined
  private session = 0
  private lastFrame = -1
  private baseline?: Points
  private suspect = 0
  private watchedFoot = 0
  private watchedSteps = 0
  private watchedAt = 0
  private lastFoot = 0
  private lastStep = -2
  private lastCall = -1
  private touchReady = false
  private reaching = 0
  private travel = 0
  private stopped = false
  private wave = 0
  private bots = [0, 0]
  private missing = false
  demo = false
  get progress() {
    return this.steps / this.goal
  }
  get counter() {
    return this.steps + ' / ' + this.goal
  }
  get stars() {
    return this.outcome === 'win' ? 3 : this.steps >= 8 ? 2 : 1
  }
  private call(text: string) {
    if (!this.demo) this.say(text, 'ja')
  }
  private move(p: Points, S: number) {
    if (this.steps === this.goal) {
      const inside = [15, 16].some(
        (i) =>
          p[i]?.v > 0.58 &&
          Math.abs(p[i].x - (p[11].x + p[12].x) / 2) < S * 0.64 &&
          p[i].y < (p[11].y + p[12].y) / 2 + S * 0.23 &&
          p[i].y > Math.min(p[11].y, p[12].y) - S * 0.95,
      )
      if (!inside && [15, 16].some((i) => p[i]?.v > 0.58)) this.touchReady = true
      if (this.touchReady && inside) this.reaching++
      else this.reaching = 0
      if (this.reaching >= 2) {
        this.outcome = 'win'
        this.score += 200
        this.call('タッチ！ きみの かち！')
      }
      return
    }
    const side = liftedFoot(p, S)
    if (side && side !== this.lastFoot && this.session - this.lastStep > 0.22) {
      this.lastFoot = side
      this.steps++
      this.score += 10
      this.lastStep = this.session
      if (!this.demo) sfx.tap()
      if (this.steps === this.goal) this.call('てを のばして タッチ！')
    }
  }
  private freeze(p: Points, S: number, now: number) {
    if (!this.baseline) {
      this.watchedFoot = 0
      this.watchedSteps = 0
      this.watchedAt = now - 200
      this.baseline = p.map((a) => ({ ...a }))
      return
    }
    // Ignore a settling step, but catch repeated alternating small steps.
    const foot = liftedFoot(p, S)
    if (foot && foot !== this.watchedFoot && now - this.watchedAt >= 200) {
      this.watchedFoot = foot
      this.watchedAt = now
      this.watchedSteps++
    }
    const moved = watched.some((i) => {
      const a = p[i],
        b = this.baseline?.[i]
      if (!a || !b || a.v < 0.58) return false
      if (b.v < 0.58) {
        this.baseline![i] = { ...a }
        return false
      }
      return Math.hypot(a.x - b.x, a.y - b.y) > S * (i === 15 || i === 16 || i >= 27 ? 0.4 : 0.24)
    })
    if (!moved) this.suspect = 0
    else if (!this.suspect) this.suspect = now
    if (this.watchedSteps >= 3 || (this.suspect && now - this.suspect >= 220)) {
      this.outcome = 'out'
      this.misses = 1
      this.call('みつかっちゃった！ もういっかい！')
    }
  }
  play({ models, g, w, h, unit, dt }: Stage) {
    const walk = this.demo ? 2.8 : [3.25, 2.83, 3.52, 3.05][this.wave % 4],
      watch = this.demo ? 1.62 : [1.83, 2.15, 1.65][this.wave % 3]
    const f = this.frame,
      p = f?.pts,
      b = f?.body
    if (!this.outcome) {
      if (!p || !b || !core.every((i) => p[i]?.v > 0.58)) {
        this.prompt = 'かたと ひざを うつそう'
        this.missing = true
      } else {
        if (this.missing) {
          this.baseline = undefined
          this.suspect = 0
          this.missing = false
        }
        this.session += dt
        const t = this.session
        if (t >= walk + watch + 0.32) {
          this.wave++
          this.session = 0
          this.stopped = false
          this.suspect = 0
          this.baseline = undefined
          this.lastStep = -2
          this.reaching = 0
        }
        const s = this.session
        if (s >= walk - 2 && this.lastCall !== this.wave) {
          this.lastCall = this.wave
          if (this.steps < this.goal) this.call('だるまさんが ころんだ！')
        }
        if (s >= walk && !this.stopped) {
          this.stopped = true
          this.reaching = 0
          if (!this.demo) sfx.tick()
          this.call('ピタッ！')
        }
        const turning = s > walk + watch
        this.prompt = turning
          ? 'まだ まってね'
          : this.stopped
            ? 'ピタッ！ とまって！'
            : s > walk - 0.48
              ? 'もうすぐ とまるよ！'
              : this.steps === this.goal
                ? 'まんなかに てを のばして！'
                : 'そのばで あしぶみ！'
        if (f.now !== this.lastFrame) {
          this.lastFrame = f.now
          if (!this.stopped) this.move(p, b.S)
          else if (!turning && s >= walk + 0.38) this.freeze(p, b.S, f.now)
        }
        if (!this.stopped) {
          this.bots[0] = Math.min(8.25, this.bots[0] + dt * (0.82 + 0.19 * Math.sin(this.time * 3)))
          this.bots[1] = Math.min(7.65, this.bots[1] + dt * (0.72 + 0.28 * Math.cos(this.time * 2)))
        }
        if (this.outcome) {
          this.hits = this.steps
          this.total = this.goal
          this.prompt = ''
          if (this.outcome === 'win')
            burst(this.particles, w * 0.5, h * 0.45, ['#ff5989', '#fff8a5', '#ffc953'], 55, 440)
        }
      }
    }
    this.travel += (this.progress - this.travel) * (1 - Math.exp(-dt * 9))
    const swing = this.stopped
      ? 0
      : Math.sin(Math.PI * (this.steps - this.travel * this.goal) * 0.66) * this.lastFoot
    const turn = clamp((this.session - walk + 0.34) / 0.34) - clamp((this.session - walk - watch) / 0.32)
    models.chase?.({
      aspect: w / h,
      clock: this.time,
      distance: this.travel,
      turn,
      swing,
      bots: this.bots,
      reach: this.outcome === 'win' ? 1 : this.reaching * 0.38,
    })
    g.save()
    for (let i = 0; i < 22; i++) {
      const x = (i * 79.3 + this.time * 24 + Math.sin(i + this.time) * 20) % w,
        y = (i * 107 + this.time * 47) % h
      g.save()
      g.translate(x, y)
      g.rotate(i + this.time * 1.8)
      g.fillStyle = '#ffd3e1c0'
      g.beginPath()
      g.ellipse(0, 0, unit * 0.009, unit * 0.004, 0, 0, 7)
      g.fill()
      g.restore()
    }
    const color = this.stopped ? '#ff3852' : '#34efcc'
    g.strokeStyle = color
    g.lineWidth = unit * 0.018
    g.strokeRect(0, 0, w, h)
    if (this.steps === this.goal && !this.stopped && !this.outcome) {
      g.beginPath()
      g.arc(w / 2, h / 2, unit * 0.088, 0, Math.PI * 2)
      g.lineWidth = 5
      g.strokeStyle = '#fff'
      g.stroke()
    }
    if (!this.outcome && !this.missing) {
      g.fillStyle = '#251839be'
      g.fillRect(w * 0.25, h * 0.84, w * 0.5, 8)
      g.fillStyle = color
      g.fillRect(
        w * 0.25,
        h * 0.84,
        w * 0.5 * clamp(this.stopped ? 1 - (this.session - walk) / watch : 1 - this.session / walk),
        8,
      )
      stamp(
        g,
        w / 2,
        h * 0.8,
        this.stopped ? 'STOP' : this.steps === this.goal ? 'TOUCH！' : 'GO！',
        unit * 0.064,
        color,
      )
    }
    g.restore()
    return !!this.outcome
  }
  end() {
    this.phase = 'end'
    if (this.outcome === 'win') sfx.success()
    else sfx.retry()
  }
}
