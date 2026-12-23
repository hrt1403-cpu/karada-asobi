import { Daruma } from './daruma'
import { Hurdles } from './hurdles'
import { COLORS, FRUITS } from '../data/words'
import { Garden } from './garden'
import { Ice } from './ice'
import { Canyon } from './canyon'
import { Harvest } from './harvest'
import { Lagoon } from './lagoon'
import { Orbit } from './orbit'
import { clamp, type Hand, type Run, type Stage } from './run'
import { makeRun } from './stage'
import type { Park } from './scenery'

// Standalone practice round. Only the choreography and object positions are scripted.
// The same play() methods as in a camera round resolve collisions and generate feedback.
export function rehearsal(id: Park, pair: boolean, w: number, h: number) {
  const game: Run = makeRun(id, 'en')
  const unit = Math.min(w, h)
  if (game instanceof Garden) {
    game.choices = [1, 0, 2].map((i) => ({ x: 0, y: 0, word: COLORS[i], hold: 0 }))
    game.target = 1
  } else if (game instanceof Ice) {
    game.next = Infinity
    game.shots = [
      { x: w * 0.22, y: h * 0.41, ax: w * 0.73, ay: h * 0.66, who: 0, t: 0, r: 0, kind: 'normal', speed: 2.85 },
    ]
  } else if (game instanceof Canyon) {
    game.step = 'windup'
    game.idx = 0
    game.ax = w * 0.5
    game.ay = h * 0.55
    game.flight = 1.65
    game.tArr = 2.75
  } else if (game instanceof Orbit) {
    game.notes = [{ ...game.notes[0], lane: 1, t: 2.7 }]
  } else if (game instanceof Lagoon) {
    game.next = Infinity
    game.mission = COLORS[0]
    game.missionEnd = 5
    game.bubbles = [0.27, 0.73, 0.5].map((x, i) => ({
      x: x * w,
      y: h * (i === 2 ? 0.67 : 0.81),
      r: unit * 0.081,
      born: 0,
      vy: h * 0.115,
      phase: i,
      wob: 0,
      kind: 'normal',
      color: COLORS[i === 2 ? 1 : 0],
      state: 'up',
    }))
  } else if (game instanceof Harvest) {
    game.next = Infinity
    game.fruits = [
      { x: w * 0.5, y: h * 0.94, vx: 0, vy: -h * 0.48, r: unit * 0.11, word: FRUITS[0], spin: 0.42, cut: -1 },
    ]
  }
  let comboShown = false,
    giantShown = false
  const previous = new Map<string, Hand>()
  function frame(stage: Stage) {
    const { dt } = stage
    game.time += dt
    const t = game.time
    function move(x: number, y: number, key = 'R') {
      const prev = previous.get(key) ?? { x, y }
      const vx = (x - prev.x) / dt,
        vy = (y - prev.y) / dt
      const hand = {
        x,
        y,
        id: key,
        vx,
        vy,
        speed: Math.hypot(vx, vy),
        prev: { x: prev.x, y: prev.y },
        lost: false,
      }
      previous.set(key, hand)
      stage.hands.push(hand)
    }
    const u = clamp((t - 1.72) / 1.02)
    const lift = Math.sin(t * 3) * unit * 0.02 * (1 - u)
    if (game instanceof Garden) move(w * 0.5 + unit * 0.35 * (1 - clamp((t - 2.2) / 0.52)), h * 0.67 + lift)
    if (game instanceof Ice) move(w * (0.87 - 0.21 * u), h * (0.82 - 0.28 * u) + lift)
    if (game instanceof Orbit) move(w * (0.57 + 0.24 * u), h * (0.82 - 0.46 * u * u) + lift)
    if (game instanceof Lagoon) {
      move(w * (0.92 - 0.19 * u), h * (0.77 - 0.26 * u) + lift)
      if (pair) move(w * (0.08 + 0.19 * u), h * (0.77 - 0.26 * u) + lift, '2L')
    }
    if (game instanceof Harvest && t > 3.84) {
      if (t < 6.12) {
        if (!comboShown) {
          comboShown = true
          game.bomb = { x: w * 0.5, y: h * 1.08, vy: -h * 1.51, r: unit * 0.078 }
          game.fruits = [0, 1, 2].map((i) => ({
            x: w * (0.3 + 0.2 * i),
            y: h * 0.52,
            vx: 0,
            vy: 0,
            r: unit * 0.09,
            word: FRUITS[3 + i],
            spin: 0.4,
            cut: -1,
          }))
        }
        for (const f of game.fruits)
          if (f.cut < 0) {
            f.y = h * (0.52 + 0.41 * (t - 4.95) ** 2)
            f.vy = 0
          }
        move(w * (0.88 - 0.76 * clamp((t - 4.78) / 0.35)), h * 0.52)
      } else {
        if (!giantShown) {
          giantShown = true
          game.beginGiant()
        }
        const p = clamp((t - 6.85) / 0.55, 0, 3)
        move(w * (0.5 - 0.36 * Math.cos(p * Math.PI)), h * 0.51 + unit * 0.11 * Math.sin(p * Math.PI))
      }
    } else if (game instanceof Canyon || game instanceof Harvest) {
      const p = clamp((t - 2.62) / 0.24)
      move(w * (0.15 + 0.7 * p), game instanceof Canyon ? h * 0.55 + lift : h * (0.83 - 0.73 * p) + lift)
      if (game instanceof Harvest && !game.hits) {
        const f = game.fruits[0]
        f.y = h * (0.94 - 0.48 * t + 0.112 * t * t)
        f.vy = h * (-0.48 + 0.224 * t)
      }
    }
    if (id === 'hoops') {
      const a = clamp((t - 1.62) / 0.42) - clamp((t - 2.7) / 0.48)
      const S = unit * 0.26,
        cy = h * 0.49
      game.frame = { cw: w, ch: h, now: t * 1000, pts: null, hands: [], body: { cx: w * 0.5, cy, S, noseY: null } }
      for (const k of [-1, 1]) move(w * 0.5 + k * S * 0.34, cy + S * (0.45 - a * 1.12), k < 0 ? 'L' : 'R')
    }
    if (id === 'racer') {
      const S = unit * 0.24,
        cy = h * 0.42
      const tilt = -0.25 * clamp((t - 1.1) / 0.8) + 0.5 * clamp((t - 3.35) / 0.8)
      const pts = Array.from({ length: 33 }, (_, i) => ({
        x: w / 2 + ((i === 11 ? -1 : 1) * S) / 2,
        y: cy + ((i === 11 ? -1 : 1) * tilt * S) / 2,
        v: 1,
      }))
      game.frame = { cw: w, ch: h, now: t * 1000, pts, hands: [], body: { cx: w / 2, cy, S, noseY: null } }
    }
    if (id === 'boxing') {
      for (const side of [-1, 1]) {
        const punch = Math.max(0, 1 - Math.abs(t - (side < 0 ? 1.48 : 3.1)) / 0.38)
        move(
          w / 2 + side * unit * (0.13 + 0.09 * punch),
          h * 0.46 + unit * 0.29 * (1 - punch),
          side < 0 ? 'L' : 'R',
        )
      }
    }
    if (id === 'pop') move(w * (0.88 - 0.38 * u), h * (0.7 - 0.15 * u))
    if (id === 'ski' || id === 'picnic' || id === 'kick') {
      const S = unit * 0.22,
        cx = w * 0.5 + (id === 'picnic' ? 0.5 * S * u : 0)
      const pts = Array.from({ length: 33 }, () => ({ x: cx, y: h * 0.4, v: 1 }))
      pts[11].x -= S / 2
      pts[12].x += S / 2
      if (id === 'ski') pts[12].y += S * 0.165 * u
      pts[25].y += S
      pts[26].y += S * (1 - 0.55 * clamp((t - 2.14) / 0.4))
      game.frame = { cw: w, ch: h, pts, now: t * 1000, hands: [], body: { cx, cy: h * 0.4, S, noseY: null } }
    }
    if (game instanceof Hurdles) {
      game.demo = true
      const lift = 0.12 * Math.sin(Math.PI * clamp((t - 2.23) / 0.67))
      game.frame = {
        cw: w,
        ch: h,
        pts: null,
        body: null,
        hands: [],
        now: t * 1000,
        jumpers: [{ left: 0.88 - lift, right: 0.88 - lift, hip: 0.54 - lift, shoulder: 0.29 - lift }],
      }
    }
    if (game instanceof Daruma) {
      game.demo = true
      game.goal = 6
      const S = unit * 0.22,
        cx = w * 0.5,
        cy = h * 0.36
      const pts = Array.from({ length: 33 }, () => ({ x: cx, y: cy + S, v: 1 }))
      pts[11] = { x: cx - S * 0.5, y: cy, v: 1 }
      pts[12] = { x: cx + S * 0.5, y: cy, v: 1 }
      if (t < 2.14 || t > 4.94) pts[25 + (Math.floor(t / 0.43) % 2)].y += 0.36 * S
      if (t > 5.85) pts[15].y = cy
      game.frame = { cw: w, ch: h, pts, body: { cx, cy, S, noseY: null }, hands: [], now: t * 1000 }
    }
    game.play(stage)
  }
  return { game, frame }
}
