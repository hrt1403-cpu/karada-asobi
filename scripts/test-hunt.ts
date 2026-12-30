import assert from 'node:assert/strict'
import { aimDelta, intersects, Sky } from '../src/hunt/flight'
assert.ok(Math.abs(aimDelta(-Math.PI + 0.1, Math.PI - 0.1) - 0.2) < 0.001)
assert.ok(intersects(3, 4, 5))
assert.ok(!intersects(4, 4, 5))
const game = new Sky()
game.fire()
game.fire()
assert.equal(game.shots.length, 1)
game.time = 0.2
game.fire(0.25, 0.75)
assert.equal(game.shots[1].x, 0.25)
game.time = 30
game.fire()
assert.equal(game.shots.length, 2)
console.log('Hunt aiming, collisions and fire rate passed')
