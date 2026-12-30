import assert from 'node:assert/strict'
import type { Detection } from '@mediapipe/tasks-vision'
import { patch, locate } from '../src/hunt/scan'
const obj = (categoryName: string, score = 0.8) =>
  ({
    categories: [{ categoryName, score }],
    boundingBox: { originX: 10, originY: 20, width: 20, height: 30 },
  }) as Detection
assert.equal(locate([obj('cup')], 100, 100)[0].x, 0.2)
for (const label of ['person', 'dog', 'bird', 'cat'])
  assert.equal(locate([obj(label), obj('chair')], 100, 100).length, 0)
assert.deepEqual(locate([obj('knife'), obj('cup', 0.3)], 100, 100), [])
const pixels = new Uint8ClampedArray(400)
assert.equal(patch(pixels, 10, 10, 0).length, 0)
pixels[0] = 240
pixels[36] = 240
assert.equal(patch(pixels, 10, 10, 0).length, 0)
pixels[4] = 255
assert.equal(patch(pixels, 10, 10, 0).length, 1)
assert.equal(patch(pixels, 10, 10, 1).length, 0)
console.log('Hunt object filters and color detection passed')
