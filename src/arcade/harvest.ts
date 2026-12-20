import { fruitMusic } from './fruitMusic'
import { bombSprite, splash, feverLights } from './slashFx'
import { FRUITS, SPECIAL_FRUITS, type Word } from '../data/words'
import { sfx } from '../lib/sfx'
import { Run, rand, sweep, swing, clamp, ring, stamp, shine, type Point, type Stage } from './run'
type Fruit = { x: number; y: number; vx: number; vy: number; r: number; word: Word; spin: number; cut: number }
const points: Record<string, number> = { grapes: 15, cherry: 15, strawberry: 12, golden: 50, starfruit: 100 }
const juice: Record<string, string> = {
  watermelon: '#fe375e',
  grapes: '#b15eff',
  lemon: '#ffff2a',
  banana: '#ffd72e',
  orange: '#ff903a',
}
import { shuffle } from '../lib/mini'
import { burst } from '../lib/fx'

const challenges = [10, 27, 44]
type Giant = {
  word: Word
  born: number
  need: number
  cuts: number[]
  last: number
  broken: number
  locked: Set<string>
}
const sparks = ['#fff580', '#fff', '#ff703c', '#ff476a']
export class Harvest extends Run {
  private music?: ReturnType<typeof fruitMusic>
  start() {
    this.music = fruitMusic()
  }
  stop() {
    this.music?.stop()
    this.music = undefined
  }
  bomb?: Point & { vy: number; r: number }
  private blast?: Point & { at: number }
  private hazards(stage: Stage, hot: boolean, S: number) {
    const { g, w, h, unit, hands, dt } = stage,
      t = this.time
    if (hot) this.bomb = undefined
    const b = this.bomb
    if (b) {
      const prev = { x: b.x, y: b.y }
      b.vy += dt * h * 1.48
      b.y += dt * b.vy
      if (b.y - b.r > h && b.vy > 0) this.bomb = undefined
      else if (b.y >= b.r && b.y <= h - b.r && hands.some((a) => swing(a, S) && sweep(a, prev, b) < b.r)) {
        const loss = Math.min(10, this.score)
        this.score -= loss
        this.label(clamp(b.x, 70, w - 70), b.y, loss ? '−' + loss : 'だいじょうぶ！', '#ab1652', 30)
        burst(this.particles, b.x, b.y, ['#ff53c6', '#ffe170', '#b694ff'], 33, unit * 0.78)
        this.blast = { ...b, at: t }
        this.bomb = undefined
        sfx.boom()
      } else {
        this.prompt = 'ばくだんは よけよう！'
        bombSprite(g, b.x, b.y, b.r, t)
      }
    }
    if (this.blast) {
      const { at, x, y } = this.blast,
        k = (t - at) / 0.42
      if (k >= 1) this.blast = undefined
      else {
        g.save()
        g.globalAlpha = 1 - k
        g.strokeStyle = '#ffb9fa'
        g.lineWidth = unit * 0.036 * (1 - k)
        g.beginPath()
        g.arc(x, y, unit * (0.07 + k * 0.29), 0, 7)
        g.stroke()
        g.restore()
      }
    }
  }
  fruits: Fruit[] = []
  next = 0
  lastCut = -10
  bestCombo = 0
  smashed = 0
  giant?: Giant
  private bag: Word[] = []
  private lastWord?: Word
  private wave = 0
  private challenge = 0
  private lastSay = -3
  private lastSound = -1
  private trails = new Map<string, (Point & { time: number })[]>()

  private drawWord() {
    if (!this.bag.length) {
      this.bag = shuffle(FRUITS)
      if (this.bag[this.bag.length - 1] === this.lastWord) this.bag.reverse()
    }
    return (this.lastWord = this.bag.pop()!)
  }
  private launch({ w, h, unit }: Stage) {
    const t = this.time,
      hot = t < this.fever
    const count = hot ? 4 : t < 4 ? 1 : t < 10 ? 2 : t < 27 ? 3 : t < 44 ? 2 : 3
    const cross = !hot && t >= 10 && t < 27
    const rain = !hot && t >= 27 && t < 44
    const flip = this.wave % 2 === 0 ? 1 : -1
    for (let j = 0; j < count; j++) {
      const lane = (j + 0.5) / count
      let word =
        j === 0 && this.wave % 14 === 10
          ? SPECIAL_FRUITS[1]
          : j === 0 && this.wave % 9 === 5
            ? SPECIAL_FRUITS[0]
            : this.drawWord()
      if (import.meta.env?.DEV) {
        const dev = window as unknown as { __forceNext?: string }
        word = SPECIAL_FRUITS.find((f) => f.id === dev.__forceNext) ?? word
        dev.__forceNext = undefined
      }
      const x = cross ? (flip > 0 ? -0.09 : 1.09) : lane
      const y = cross ? 0.63 + lane * 0.22 : rain ? -0.09 : 1.11
      const vx = cross
        ? flip * (0.66 + lane * 0.22)
        : rain
          ? j === 0
            ? 0.14
            : -0.14
          : (0.5 - lane) * 0.23 + rand(-0.055, 0.055)
      const vy = cross ? -0.88 : rain ? 0.08 : -(1.41 + 0.12 * Math.sin(this.wave * 1.8) + 0.06 * Math.sin(j * 2))
      this.fruits.push({
        x: x * w,
        y: y * h,
        vx: vx * w,
        vy: vy * h,
        r: unit * rand(0.084, 0.11),
        spin: rand(-1, 1),
        cut: -1,
        word,
      })
      this.total++
    }
    if (!hot && t >= 4 && this.wave % 3 === 1 && !this.bomb) {
      this.bomb = {
        x: w * (count === 2 ? 0.5 : flip > 0 ? 0.33 : 0.67),
        y: h * 1.11,
        r: unit * 0.078,
        vy: -1.47 * h,
      }
    }
    this.wave++
    this.next = t + (hot ? 0.76 : cross ? 1.18 : rain ? 0.91 : t < 4 ? 1.32 : 1.09)
  }
  private learn(word: Word) {
    const l = this.word(word, this.hits - 1)
    if (this.time - this.lastSay > 1.22) {
      this.say(l === 'en' ? word.en : word.jaSay, l)
      this.lastSay = this.time
    }
  }
  private ribbons({ g, hands, visualHands = hands, unit }: Stage) {
    for (const a of visualHands) {
      const trail = this.trails.get(a.id) ?? []
      if (!trail.length || Math.hypot(a.x - a.prev.x, a.y - a.prev.y) > 1)
        trail.push({ x: a.x, y: a.y, time: this.time })
      this.trails.set(a.id, trail)
    }
    g.save()
    g.lineCap = 'round'
    for (const [id, path] of this.trails) {
      while (path.length && path[0].time < this.time - 0.17) path.shift()
      if (!path.length) {
        this.trails.delete(id)
        continue
      }
      for (let i = 1; i < path.length; i++) {
        g.globalAlpha = (0.8 * i) / path.length
        g.beginPath()
        g.moveTo(path[i - 1].x, path[i - 1].y)
        g.lineTo(path[i].x, path[i].y)
        g.lineWidth = (unit * 0.043 * i) / path.length
        g.strokeStyle = this.fever > this.time ? '#ffb700' : id.endsWith('L') ? '#ff438e' : '#27eafa'
        g.stroke()
        g.lineWidth *= 0.57
        g.strokeStyle = 'white'
        g.stroke()
      }
    }
    g.restore()
  }
  beginGiant() {
    this.bomb = undefined
    this.fruits.length = 0
    const i = this.challenge++
    const word = [FRUITS[7], FRUITS[4], SPECIAL_FRUITS[0]][i]
    this.giant = { word, born: this.time, need: 3 + i, cuts: [], locked: new Set(), last: -10, broken: -1 }
    this.combo = 0
    this.fever = 0
    this.total++
    sfx.tick()
  }
  private giantRound({ models, w, h, unit, g, hands }: Stage, b: Giant, S: number) {
    const t = this.time,
      age = t - b.born,
      limit = 7 + this.challenge * 0.4
    const entrance = clamp(age / 0.55)
    const x = w * 0.5,
      y = h * (0.51 + 0.7 * (1 - entrance) ** 3)
    const r = unit * 0.211,
      center = { x, y }
    if (b.broken >= 0) {
      const a = t - b.broken
      for (let j = 0; j < 6; j++) {
        const angle = (j * Math.PI) / 3 + 0.28
        models.put(
          'slice:' + b.word.id,
          x + Math.cos(angle) * a * unit * 1.1,
          y + Math.sin(angle) * a * unit + a * a * unit * 0.65,
          r * 0.48 * (1 - a),
          angle + a * 6,
          j + a * 7,
        )
      }
      ring(g, x, y, r * (1 + a * 3), '#fff5a7', Math.max(1, 12 * (1 - a)))
      if (a > 0.7) {
        this.giant = undefined
        this.next = t
        this.prompt = ''
      }
      return
    }
    if (age > limit) {
      this.giant = undefined
      this.misses++
      this.next = t + 0.4
      this.prompt = ''
      this.label(x, y, 'つぎも いこう！')
      return
    }
    this.prompt = 'なんども きって！'
    // A swipe counts once. That same hand must travel outside the rind to rearm.
    for (const a of hands) {
      const outside = Math.hypot(a.x - x, a.y - y) > r * 1.06
      if (!b.locked.has(a.id) && entrance === 1 && swing(a, S) && sweep(a, center, center) < r * 0.95) {
        b.locked.add(a.id)
        if (t - b.last > 0.135) {
          b.last = t
          b.cuts.push(Math.atan2(a.y - a.prev.y, a.x - a.prev.x))
          burst(this.particles, x, y, sparks, 15, unit * 0.92)
          sfx.crack()
          if (b.cuts.length === b.need) {
            b.broken = t
            this.smashed++
            this.award(center, 100, '#fff #ffde45 #ff5086 #72ffdc'.split(' '), 'だいせいこう！ +100', 55)
            this.learn(b.word)
            this.fever = t + 5.7
            this.prompt = ''
            sfx.bigslice()
            return
          }
        }
      }
      if (outside) b.locked.delete(a.id)
    }
    const impact = clamp(1 - (t - b.last) / 0.23)
    const radius = r * (1 + 0.08 * impact)
    models.put(b.word.id, x, y, radius, impact * 0.09 * Math.sin(t * 55), 0.08 * Math.sin(t * 2))
    g.save()
    g.translate(x, y)
    for (let i = 0; i < 18; i++) {
      g.rotate(Math.PI / 9)
      g.fillStyle = i % 2 ? '#fff17f73' : '#fff5'
      g.beginPath()
      g.moveTo(-3, -r * 1.19)
      g.lineTo(3, -r * 1.19)
      g.lineTo(Math.sin(t) * 8, -r * (1.42 + 0.15 * Math.sin(i + t * 4)))
      g.fill()
    }
    g.restore()
    ring(g, x, y, r * 1.1, '#28193c', 9)
    ring(g, x, y, r * 1.1, '#ffec69', 6, 1 - age / limit)
    for (let i = 0; i < b.need; i++) {
      const px = x + (i - (b.need - 1) / 2) * r * 0.42
      g.beginPath()
      g.arc(px, y + r * 1.37, r * 0.138, 0, 7)
      g.fillStyle = i < b.cuts.length ? '#ffde2d' : '#372040'
      g.fill()
      g.lineWidth = 3
      g.strokeStyle = '#fff'
      g.stroke()
    }
    g.save()
    g.translate(x, y)
    b.cuts.forEach((angle, i) => {
      g.save()
      g.rotate(angle + i * 0.32)
      g.beginPath()
      for (let j = 0; j <= 8; j++) g.lineTo((j / 4 - 1) * radius * 0.96, Math.sin(j * 4 + i) * radius * 0.09)
      g.lineWidth = 6
      g.strokeStyle = '#602036'
      g.stroke()
      g.lineWidth = 2.7
      g.strokeStyle = '#fff6a3'
      g.stroke()
      g.restore()
    })
    g.restore()
    stamp(g, x, y - r * 1.4, 'あと ' + (b.need - b.cuts.length) + ' かい', unit * 0.062, '#fff69a')
  }
  play(stage: Stage) {
    const { models, g, w, h, unit, hands, dt } = stage,
      t = this.time
    if (t >= 60) return true
    const S = this.frame?.body?.S ?? unit * 0.24
    const due = challenges[this.challenge] ?? Infinity
    if (!this.giant && t >= due) this.beginGiant()
    if (t - this.lastCut > 1.4) this.combo = 0
    if (this.giant) {
      this.music?.tick(false)
      this.giantRound(stage, this.giant, S)
      this.ribbons(stage)
      return false
    }
    if (t >= 52 && this.fever < 60) {
      this.fever = 60
      sfx.fanfare()
    }
    const hot = t < this.fever
    this.prompt = hot
      ? ''
      : due - t < 1
        ? 'おおきいのが くるよ！'
        : t >= 27 && t < 44
          ? 'くだものの あめ！'
          : t >= 10 && t < 27
            ? 'よこから くるよ！'
            : ''
    if (t >= this.next && due - t > 2.15 && t < 59.35) this.launch(stage)
    this.music?.tick(hot)
    if (hot) {
      feverLights(stage, t)
      for (let i = 0; i < 16; i++) {
        const x = (((i * 83) % 101) / 101) * w,
          y = h * (1 - ((t * 0.6 + i * 0.32) % 1))
        g.fillStyle = '#ffe765bd'
        g.fillRect(x, y, 3, unit * 0.047)
      }
    }
    this.hazards(stage, hot, S)
    for (const f of this.fruits) {
      const before = { x: f.x, y: f.y }
      f.x += dt * f.vx
      f.vy += dt * h * 1.48
      f.y += dt * f.vy
      const id = f.word.id
      if (f.cut >= 0) {
        const a = t - f.cut
        splash(stage, f.x - f.vx * a, f.y - f.vy * a + 0.74 * h * a * a, juice[id] ?? '#ff4562', a)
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
      const special = SPECIAL_FRUITS.includes(f.word)
      if (special) shine(g, f.x, f.y, f.r * 1.8, '#fff86a88')
      models.put(id, f.x, f.y, f.r, t * f.spin * 1.5, 0.48 * Math.sin(t * 4 + f.spin))
      if (
        !hands.some(
          (a) => swing(a, S) && sweep(a, before, f) < f.r + 10 && Math.hypot(a.vx - f.vx, a.vy - f.vy) > S * 1.4,
        )
      )
        continue
      f.cut = t
      f.vy = -h * 0.19
      const quick = t - this.lastCut < 0.25
      this.lastCut = t
      const value = ((points[id] ?? 10) + Math.min(this.combo, 5) * 5 + (quick ? 10 : 0)) * (hot ? 2 : 1)
      this.award(
        f,
        value,
        [juice[id] ?? '#ff4c64', '#ffdc73', '#fff'],
        quick ? 'まとめぎり +' + value : '',
        special ? 35 : 15,
      )
      this.bestCombo = Math.max(this.bestCombo, this.combo)
      if (special || this.combo % 5 === 0) sfx.bigslice()
      else if (t - this.lastSound > 0.06) sfx.slice()
      this.lastSound = t
      if (id === 'starfruit') this.fever = Math.max(this.fever, t + 5)
      this.learn(f.word)
    }
    this.fruits = this.fruits.filter((f) => {
      if (f.cut >= 0) return t - f.cut < 0.64
      const keep = f.y < h * 1.2 && f.x > -0.3 * w && f.x < 1.3 * w
      if (!keep) this.misses++
      return keep
    })
    if (this.combo >= 2) {
      const width = unit * 0.52
      g.fillStyle = '#31194f'
      g.fillRect((w - width) / 2, h * 0.83, width, 7)
      g.fillStyle = '#ffde48'
      g.fillRect((w - width) / 2, h * 0.83, width * (1 - (t - this.lastCut) / 1.4), 7)
      stamp(
        g,
        w * 0.5,
        h * 0.79,
        this.combo + ' コンボ！',
        unit * (0.082 + 0.035 * clamp(1 - (t - this.lastCut) * 5)),
        '#fff76f',
      )
    }
    this.ribbons(stage)
    return false
  }
}
