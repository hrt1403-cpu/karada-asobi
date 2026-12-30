import assert from 'node:assert/strict'
import { pairFrame } from '../src/lib/pair'
import { coverage } from '../src/paint/ink'
const make = (x: number, s: number) =>
  Array.from({ length: 33 }, (_, i) => ({
    x: x + s * (i === 11 ? -0.5 : i === 12 ? 0.5 : i === 15 ? 1 : 0),
    y: i === 15 ? 0.5 - s : 0.5,
    visibility: 1,
  }))
const pair = pairFrame([make(0.25, 0.16), make(0.75, 0.09)], true, 100, 100, 0, 1)
assert.ok(pair.hint.startsWith('✨'))
const [blue, pink] = [pair.hands[0], pair.hands[2]]
assert.equal(blue.id, '2L')
assert.equal(pink.id, 'L')
assert.ok(Math.hypot(pink.x - blue.x, pink.y - blue.y) < 1e-6)
assert.deepEqual(
  coverage(new Uint8ClampedArray([255, 0, 100, 255, 0, 100, 255, 255, 0, 0, 0, 0, 0, 100, 255, 255])),
  [25, 50],
)
console.log('Paint sides, relative reach and coverage passed')
