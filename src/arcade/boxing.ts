import { Run, ring, shine, stamp, sweep, type Stage } from './run'
import { DIRECTIONS } from '../data/words'
import { sfx } from '../lib/sfx'

type Guard = {
  baseY: number
  lastZ?: number
  depth?: number
  locked: boolean
  last: number
  hitDepth?: number
  hitY: number
}
export class Boxing extends Run {
  duration = 40
  private guards = new Map<string, Guard>()
  private lastHit = -5
  private lastSide = 0
  private lastCue = -1
  private next = 0
  private index = 0
  private height = 0
  private wanted = 0
  get stars() {
    return this.hits >= 16 ? 3 : this.hits >= 6 ? 2 : 1
  }
  play({ g, models, w, h, unit: u, hands, visualHands = hands }: Stage) {
    const t = this.time,
      r = u * 0.124,
      S = this.frame?.body?.S ?? u * 0.26
    const x = (i: number) => w / 2 + (i ? 1 : -1) * Math.min(u * 0.26, Math.max(u * 0.19, S * 0.8))
    const y = h * 0.46 + this.height * u
    const hot = t >= 30
    if (hot) this.fever = this.duration
    const active = t >= this.next
    const word = DIRECTIONS[this.wanted]
    if (active && this.lastCue !== this.index) {
      this.lastCue = this.index
      const lang = this.word(word, this.index)
      this.prompt = (lang === 'en' ? word.en.toUpperCase() : word.ja) + '！ パンチ！'
      this.say(lang === 'en' ? word.en : word.jaSay, lang)
    }
    const age = t - this.lastHit
    for (const i of [0, 1]) {
      const lit = active && i === this.wanted
      const recoil = i === this.lastSide ? Math.max(0, 1 - age / 0.32) : 0
      const radius = r * (1 - 0.35 * recoil + (lit ? 0.035 * Math.sin(t * 7) : 0))
      const py = y - recoil * r * 0.55
      models.put(lit ? 'lit' : 'mitt', x(i), py, radius, (i ? 1 : -1) * (0.15 + recoil * 0.5), 0, 110)
      if (lit) {
        const color = hot ? '#ff89da' : '#fff36a'
        shine(g, x(i), py, r * 1.9, hot ? '#ff41ac55' : '#ffbd2a55')
        ring(g, x(i), py, radius * 1.19, color, u * 0.009)
        for (let j = 0; j < 8; j++) {
          const a = t * 1.8 + (j * Math.PI) / 4
          ring(g, x(i) + Math.cos(a) * r * 1.35, py + Math.sin(a) * r * 1.35, r * 0.035, color, 3)
        }
      }
      if (recoil) ring(g, x(i), py, r * (2 - recoil), '#fff4b6', recoil * 9)
    }
    for (const hand of visualHands) {
      const left = hand.id === 'L'
      models.put(left ? 'jabL' : 'jabR', hand.x, hand.y, u * 0.095, (left ? -1 : 1) * 0.22, 0, 630)
    }
    if (t - this.lastHit > 2.6) this.combo = 0
    stamp(
      g,
      w / 2,
      h * 0.22,
      hot ? 'RUSH ×2' : this.combo > 1 ? this.combo + ' COMBO' : '★ BOXING ★',
      u * 0.056,
      hot ? '#ffe640' : '#fff',
    )
    if (age < 0.4) stamp(g, w / 2, h * 0.69, 'POW!', u * (0.11 - 0.08 * age), '#ffdf45')
    for (const id of this.guards.keys()) if (!hands.some((a) => a.id === id)) this.guards.delete(id)
    for (const a of hands) {
      const i = a.id === 'L' ? 15 : 16,
        p = this.frame?.pts
      const wrist = p?.[i],
        shoulder = p?.[i - 4]
      const z =
        wrist && shoulder && wrist.v > 0.5 && shoulder.v > 0.5 && wrist.z != null && shoulder.z != null
          ? (shoulder.z - wrist.z) / S
          : undefined
      let guard = this.guards.get(a.id)
      if (!guard || t - guard.last > 0.18) {
        this.guards.set(a.id, { baseY: a.y, lastZ: z, locked: false, last: t, depth: z, hitY: 0 })
        continue
      }
      guard.last = t
      const advancing = z != null && guard.lastZ != null && z > guard.lastZ + 0.015
      guard.lastZ = z
      if (guard.locked) {
        if (a.y > guard.hitY + S * 0.34 || (z != null && guard.hitDepth != null && z < guard.hitDepth - 0.23)) {
          guard.locked = false
          guard.depth = z
          guard.baseY = a.y
        }
        continue
      }
      if (z != null) guard.depth = Math.min(guard.depth ?? z, z)
      guard.baseY = Math.max(guard.baseY, a.y)
      if (t < this.next) continue
      const target = { x: x(this.wanted), y }
      const forward = advancing && z != null && guard.depth != null && z - guard.depth > 0.33
      const up = guard.baseY - a.y > S * 0.19 && a.vy < -0.75 * S && a.prev.y > a.y && a.prev.y > y
      if (!(up || forward) || sweep(a, target, target) > r * 1.28) continue
      guard.locked = true
      guard.hitDepth = z
      guard.hitY = a.y
      this.lastHit = t
      this.lastSide = this.wanted
      this.total++
      this.award(
        target,
        (hot ? 2 : 1) * (20 + Math.min(5, this.combo) * 5),
        ['#ffdc35', '#fff', '#ff4678', '#52fff2'],
        '',
        24,
      )
      if (this.phase === 'play') sfx.punch()
      this.index++
      this.next = t + (hot ? 0.34 : 0.52)
      this.wanted = [0, 1, 0, 1, 1, 0, 0, 1][this.index % 8]
      this.height = [0, 0, -0.065, 0.045][this.index % 4]
      this.prompt = 'てを もどそう！'
      break
    }
    return t >= this.duration
  }
}
