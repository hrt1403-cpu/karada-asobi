import { rehearsal } from '../src/arcade/demo'
import assert from 'node:assert/strict'
import { Garden } from '../src/arcade/garden'
import { Canyon, distance } from '../src/arcade/canyon'
import { Orbit, judgement } from '../src/arcade/orbit'
import { Ice } from '../src/arcade/ice'
import { Harvest } from '../src/arcade/harvest'
import { Lagoon } from '../src/arcade/lagoon'
import { sweep, type Hand, type Stage, type Run } from '../src/arcade/run'

// Only the drawing surfaces are stubs. Advance the real game clocks and collisions.
const stage = {
  w: 400,
  h: 700,
  unit: 400,
  dt: 1 / 60,
  hands: [],
  models: { put: () => ({ visible: true }) },
  g: new Proxy({}, { get: () => () => ({ addColorStop() {} }) }),
} as unknown as Stage
function step(game: Run, point?: { x: number; y: number }, fast = false) {
  game.time += stage.dt
  stage.hands = point
    ? [
        {
          id: 'L',
          x: point.x,
          y: point.y,
          prev: { x: point.x - (fast ? 70 : 0), y: point.y },
          vx: fast ? 2400 : 0,
          vy: 0,
          speed: fast ? 2400 : 0,
        } as Hand,
      ]
    : []
  return game.play(stage)
}
assert.equal(sweep({ prev: { x: 0, y: 0 }, x: 100, y: 0 } as Hand, { x: 50, y: 0 }, { x: 50, y: 0 }), 0)
assert(distance(0, 1500, false) > distance(0.16, 1500, false))
assert.equal(judgement(0.34), 'miss')
const garden = new Garden('mole', 'en')
for (let i = 0; i < 1800; i++) if (step(garden, garden.choices[garden.target])) break
assert.equal(garden.hits, 12)
assert.equal(garden.misses, 0)
const harvest = new Harvest('slash', 'ja')
for (let i = 0; i < 30; i++) step(harvest, harvest.fruits[0])
assert.equal(harvest.score, 0)
step(harvest, harvest.fruits[0], true)
assert.equal(harvest.hits, 1)
const ice = new Ice('keeper', 'mix')
const lagoon = new Lagoon('bubble', 'ja')
const canyon = new Canyon('homerun', 'en')
const orbit = new Orbit('en')
for (const game of [ice, lagoon, canyon, orbit]) {
  let ended = false
  for (let i = 0; i < 9000 && !ended; i++) {
    if (game === ice) ended = step(game, ice.shots[0])
    else if (game === lagoon) ended = step(game, lagoon.bubbles[0])
    else if (game === canyon)
      ended = step(game, { x: canyon.ax, y: canyon.ay }, Math.abs(canyon.time - canyon.tArr) < 0.03)
    else ended = step(game, orbit.notes.find((n) => Math.abs(n.t - orbit.time) < 0.03)?.target)
  }
  assert(ended && game.score > 0, game.id)
}
assert.equal(lagoon.team[0], lagoon.score)
assert.equal(lagoon.team[1], 0)
assert.equal(canyon.hits, 10)
console.log('Six arcade games passed')

for (const [w, h] of [
  [270, 440],
  [360, 600],
  [800, 168],
  [960, 470],
]) {
  for (const dt of [1 / 60, 0.06, 0.1]) {
    for (const id of ['bubble', 'slash', 'keeper', 'homerun', 'rhythm', 'mole'] as const) {
      const { frame, game } = rehearsal(id, true, w, h)
      while (game.time < 3.84 && !(id === 'mole' && game.hits && game.time >= 3.03)) {
        frame({ ...stage, w, h, unit: Math.min(w, h), hands: [], dt })
      }
      assert.equal(game.hits, id === 'bubble' ? 2 : 1, id + ' tutorial hits')
      assert.equal(game.misses, 0, id + ' tutorial misses')
    }
  }
}
console.log('Tutorial hits and timing passed')

import { Field } from '../src/arcade/field'
for (const id of ['kick', 'ski', 'picnic', 'pop'] as const) {
  const silent = new Field(id, 'ja')
  for (let i = 0; i < 2410; i++) step(silent)
  assert.equal(silent.score, 0, id + ' must require real input')
  for (const [w, h] of [
    [340, 520],
    [820, 245],
  ]) {
    const clip = rehearsal(id, false, w, h)
    for (let i = 0; i < 229; i++) clip.frame({ ...stage, w, h, unit: Math.min(w, h), hands: [], dt: 1 / 60 })
    assert.ok(clip.game.score > 0, id + ' demonstration')
    assert.ok(clip.game.learned.length > 0)
  }
}
const kick = new Field('kick', 'ja')
const pts = Array.from({ length: 33 }, () => ({ x: 200, y: 350, v: 1 }))
pts[25].y = pts[26].y = 450
kick.frame = { cw: 400, ch: 700, now: 0, body: { cx: 200, cy: 200, S: 100, noseY: 140 }, hands: [], pts }
for (let i = 0; i < 40; i++) step(kick)
pts[25].y = 400
for (let i = 0; i < 200; i++) step(kick)
assert.equal(kick.hits, 1, 'holding a knee up must not repeatedly score')
pts[25].y = 450
for (let i = 0; i < 20; i++) step(kick)
pts[26].v = 0.2
pts[26].y = 400
for (let i = 0; i < 90; i++) step(kick)
assert.equal(kick.hits, 1, 'low-confidence knee must not score')
console.log('New sports, body controls and balloons passed')

const demo = rehearsal('slash', false, 400, 700)
while (demo.game.time < 9.45) demo.frame({ ...stage, dt: 1 / 60, hands: [] })
assert(demo.game instanceof Harvest)
assert.equal(demo.game.smashed, 1)
assert.equal(demo.game.bestCombo, 3)
const challenge = new Harvest('slash', 'ja')
challenge.time = 10
for (let i = 0; i < 70; i++) step(challenge, { x: 200, y: 357 })
assert.equal(challenge.score, 0)
for (let j = 0; j < 15; j++) step(challenge, { x: 200, y: 357 }, true)
assert.equal(challenge.giant?.cuts.length, 1)
assert.equal(challenge.score, 0)
for (let j = 0; j < 2; j++) {
  for (let n = 0; n < 12; n++) step(challenge, { x: 20, y: 357 })
  step(challenge, { x: 200, y: 357 }, true)
}
assert.equal(challenge.score, 100)
assert.equal(challenge.smashed, 1)
assert(challenge.fever > challenge.time)
const noSwing = new Harvest('slash', 'en')
for (let i = 0; i < 3600; i++) step(noSwing)
assert.equal(noSwing.score, 0)
assert.equal(noSwing.smashed, 0)
console.log('Slash combo, giant fruit and repeat-swipe requirements passed')
const danger = new Harvest('slash', 'ja')
danger.next = Infinity
danger.score = 24
const bomb = () => ({ x: 200, y: 300, vy: 0, r: 32 })
danger.bomb = bomb()
step(danger, bomb())
assert.equal(danger.score, 24)
step(danger, bomb(), true)
assert.equal(danger.score, 14)
assert.equal(danger.bomb, undefined)
assert.equal(danger.hits, 0)
danger.score = 3
danger.bomb = bomb()
step(danger, bomb(), true)
assert.equal(danger.score, 0)
danger.fever = 5
danger.bomb = bomb()
step(danger)
assert.equal(danger.bomb, undefined)

import { Hurdles } from '../src/arcade/hurdles'
import { jumpLanes, Takeoff } from '../src/lib/jump'
const stand = { left: 0.9, right: 0.9, hip: 0.55, shoulder: 0.25 }
const air = { left: 0.85, right: 0.85, hip: 0.5, shoulder: 0.2 }
const takeoff = new Takeoff()
for (let n = 0; n < 8; n++) assert(!takeoff.sample(stand, n * 50))
let sampleTime = 400
for (const j of [{ ...air, right: 0.9 }, { ...stand, hip: 0.63 }, stand]) {
  for (let n = 0; n < 3; n++) {
    assert(!takeoff.sample(j, sampleTime))
    sampleTime += 50
  }
}
assert(!takeoff.sample(air, 900))
assert(!takeoff.sample(air, 900))
assert(takeoff.sample(air, 950))
assert(!takeoff.sample(air, 1000))
assert(!takeoff.sample(null, 1050))
assert(!takeoff.sample(air, 1100))
const pos = (x: number) =>
  Array.from({ length: 33 }, (_, i) => ({ x, y: i < 15 ? 0.25 : i < 25 ? 0.55 : 0.9, visibility: 1 }))
const bad = pos(0.25)
bad[27].visibility = 0.2
assert.deepEqual(jumpLanes([pos(0.75), bad], true, true), [stand, null])
const hurdles = new Hurdles('jump', 'en', true)
for (let i = 0; i < 60; i++) step(hurdles)
assert.equal(hurdles.time, 0)
for (let i = 0; i < 2300; i++) {
  const a = i >= 140 && i < 156 ? air : stand,
    b = i >= 360 && i < 380 ? air : stand
  hurdles.frame = { now: (i * 1000) / 60, jumpers: [a, b], hands: [], body: null, pts: null, cw: 400, ch: 700 }
  if (step(hurdles)) break
}
assert.deepEqual(hurdles.team, [30, 30])
assert.equal(hurdles.score, 60)
assert.equal(hurdles.total, 24)
assert.equal(hurdles.misses, 22)
const practice = rehearsal('jump', false, 400, 700)
for (let i = 0; i < 220; i++) practice.frame(stage)
assert.equal(practice.game.hits, 1)
console.log('Jump timing, grounding, missing feet, tutorial and independent lanes passed')
const solo = new Hurdles('jump', 'ja')
for (let i = 0; i < 2300; i++) {
  const jumping = i > 30 && i < 50
  solo.frame = {
    now: (i * 1000) / 60,
    jumpers: [jumping ? air : stand],
    hands: [],
    body: null,
    pts: null,
    cw: 400,
    ch: 700,
  }
  if (step(solo)) break
}
assert.equal(solo.score, 0, 'an early jump cannot clear a later hurdle')
assert.equal(solo.misses, 12)

import { Daruma } from '../src/arcade/daruma'
function march(game: Daruma, knee = 0, hand = false, shift = 0, lift = 30) {
  const pts = Array.from({ length: 33 }, (_, i) => ({
    x: i === 11 ? 150 : i === 12 ? 250 : 200,
    y: (i <= 12 ? 200 : i >= 25 ? 390 : 300) + shift,
    v: 1,
  }))
  if (knee) pts[knee].y -= lift
  if (hand) pts[15].y = 200
  game.frame = {
    body: { cx: 200, cy: 200 + shift, S: 100, noseY: null },
    pts,
    hands: [],
    cw: 400,
    ch: 700,
    now: game.time * 1000,
  }
  return step(game)
}
const still = new Daruma('daruma', 'ja')
for (let i = 0; i < 380; i++) march(still, 25, false, i % 4)
assert.equal(still.steps, 1)
assert.equal(still.outcome, undefined)
const caught = new Daruma('daruma', 'ja')
for (let i = 0; i < 230; i++) march(caught)
for (let i = 0; i < 20; i++) march(caught, 0, true)
assert.equal(caught.outcome, 'out')
const chase = new Daruma('daruma', 'ja')
for (let i = 0; i < 13; i++) for (let j = 0; j < 15; j++) march(chase, 25 + (i % 2))
assert.equal(chase.steps, 13)
for (let i = 0; i < 160; i++) march(chase, 25)
for (let i = 0; i < 4; i++) for (let j = 0; j < 15; j++) march(chase, 26 - (i % 2))
assert.equal(chase.steps, 16)
assert.equal(chase.outcome, undefined)
march(chase, 0, true)
march(chase, 0, true)
assert.equal(chase.outcome, 'win')

const gentle = new Daruma('daruma', 'ja')
for (let i = 0; i < 60; i++) march(gentle, 25 + (i % 2), false, 0, 4)
assert.equal(gentle.steps, 0)
for (let i = 0; i < 6; i++) for (let j = 0; j < 20; j++) march(gentle, 25 + (i % 2), false, 0, 10)
assert.equal(gentle.steps, 6)
for (let i = 0; i < 50; i++) march(gentle, 0, i >= 16 && i < 36)
for (let i = 0; i < 50; i++) march(gentle, 0, i < 9, 18)
assert.equal(gentle.outcome, undefined)
const walking = new Daruma('daruma', 'ja')
for (let i = 0; i < 230; i++) march(walking)
for (let i = 0; i < 60; i++) march(walking, 25 + (Math.floor(i / 20) % 2), false, 0, 10)
assert.equal(walking.outcome, 'out')
console.log('Daruma light steps, settling, sway and continued walking passed')

import { Boxing } from '../src/arcade/boxing'
for (const dt of [1 / 60, 0.1]) {
  const demo = rehearsal('boxing', false, 400, 700)
  for (let t = 0; t < 3.8; t += dt) demo.frame({ ...stage, hands: [], dt })
  assert.equal(demo.game.hits, 2)
}
const boxer = new Boxing('boxing', 'ja')
function punch(x: number, z: number) {
  const pts = Array.from({ length: 33 }, (_, i) => ({ x, y: 322, z: i === 15 ? z : 0, v: 1 }))
  boxer.frame = {
    pts,
    body: { cx: 200, cy: 322, S: 100, noseY: null },
    now: boxer.time * 1000,
    hands: [],
    cw: 400,
    ch: 700,
  }
  step(boxer, { x, y: 322 })
}
for (let i = 0; i < 60; i++) punch(120, 0)
assert.equal(boxer.hits, 0)
punch(120, -40)
assert.equal(boxer.hits, 1)
for (let i = 0; i < 60; i++) punch(280, -40)
assert.equal(boxer.hits, 1)
punch(280, 0)
punch(280, -40)
assert.equal(boxer.hits, 2)
console.log('Boxing tutorial, forward punches, held guard and retraction passed')

const basketDemo = rehearsal('hoops', false, 400, 700)
for (let i = 0; i < 280; i++) basketDemo.frame({ ...stage, hands: [] })
assert.equal(basketDemo.game.hits, 1)
assert.equal(basketDemo.game.score, 30)

import { Hoops } from '../src/arcade/hoops'
import { Racer } from '../src/arcade/racer'
for (const dt of [1 / 60, 0.1]) {
  for (const [w, h] of [
    [360, 600],
    [820, 280],
  ]) {
    for (const id of ['racer', 'hoops'] as const) {
      const clip = rehearsal(id, false, w, h)
      for (let i = 0; i < 4.8 / dt; i++) clip.frame({ ...stage, w, h, unit: Math.min(w, h), hands: [], dt })
      assert.equal(clip.game.hits, 1, id + ' demo')
      assert.equal(clip.game.learned.length > 0, true)
    }
  }
}
for (const game of [new Racer('racer', 'ja'), new Hoops('hoops', 'en')]) {
  for (let i = 0; i < 2700; i++) if (step(game)) break
  assert.equal(game.score, 0)
  assert.equal(game.hits, 0)
  if (game instanceof Racer) assert.equal(game.misses, 18)
}
const shot = new Hoops('hoops', 'ja')
function toss(y: number, x = 200) {
  shot.time += 1 / 30
  shot.frame = {
    pts: null,
    cw: 400,
    ch: 700,
    now: shot.time * 1000,
    body: { cx: 200, cy: 330, S: 100, noseY: null },
    hands: [],
  }
  shot.play({
    ...stage,
    dt: 1 / 30,
    hands: ['L', 'R'].map((id, i) => ({ id, x: x + 30 * (i ? 1 : -1), y }) as Hand),
  })
}
for (let i = 0; i < 50; i++) toss(255)
assert.equal(shot.total, 0)
toss(380)
for (let i = 0; i < 70; i++) toss(255)
assert.equal(shot.hits, 1)
for (let i = 0; i < 20; i++) toss(380, 268)
for (let i = 0; i < 50; i++) toss(250, 268)
assert.equal(shot.misses, 1)
assert.equal(shot.score, 30)
console.log('Basketball reset, aiming, slalom, missing input and landscape demos passed')

const slalom = new Racer('racer', 'mix')
for (let i = 0; i < 2462; i++) {
  const tilt = [-1, 1, -1, -1, 1, 1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 1, -1][slalom.total] ?? 0
  const pts = Array.from({ length: 33 }, (_, n) => ({
    x: n === 11 ? 150 : 250,
    y: 200 + (n === 11 ? -12 : 12) * tilt,
    v: 1,
  }))
  slalom.frame = {
    body: { cx: 200, cy: 200, S: 100, noseY: null },
    pts,
    hands: [],
    cw: 400,
    ch: 700,
    now: (i * 1000) / 60,
  }
  if (step(slalom)) break
}
assert.equal(slalom.hits, 18)
assert.equal(slalom.misses, 0)
assert.equal(slalom.score, 40 + 45 + 50 + 55 + 8 * 60 + 6 * 120)
