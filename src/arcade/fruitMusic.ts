import { audioOut } from '../lib/sfx'

// Original eight-bar marimba tune and four-bar double-time festival refrain.
// Each cell is an eighth note. Schedule ahead on the audio clock, independent of rendering.
const grove = [
  [76, 0, 79, 81, 0, 79, 72, 0],
  [74, 76, 0, 79, 0, 74, 71, 0],
  [72, 0, 76, 79, 81, 0, 84, 81],
  [79, 76, 0, 74, 0, 72, 69, 0],
  [76, 79, 84, 0, 83, 79, 76, 0],
  [74, 0, 79, 83, 86, 0, 83, 79],
  [81, 79, 76, 72, 0, 74, 76, 81],
  [79, 0, 74, 71, 72, 0, 0, 0],
]
const parade = [
  [81, 84, 88, 84, 91, 88, 84, 88],
  [89, 0, 89, 88, 84, 81, 84, 86],
  [88, 91, 88, 84, 79, 84, 88, 91],
  [93, 91, 86, 83, 79, 83, 86, 88],
]
const court = [
  [72, 0, 76, 79, 0, 76, 81, 79],
  [71, 0, 74, 0, 79, 0, 74, 71],
  [69, 72, 76, 0, 81, 0, 79, 76],
  [77, 0, 72, 69, 0, 72, 74, 0],
]
const pulse = [
  [60, 67, 72, 79, 76, 67, 74, 72],
  [59, 67, 71, 74, 79, 74, 71, 67],
  [57, 64, 69, 76, 81, 76, 72, 69],
  [53, 60, 65, 72, 77, 76, 72, 67],
]
export function fruitMusic(theme: 'fruit' | 'court' | 'race' = 'fruit') {
  const graph = audioOut()
  if (!graph) return
  const { ctx, out } = graph
  const bus = ctx.createGain()
  bus.connect(out)
  let next = 0,
    index = 0,
    fast = false
  function note(midi: number, at: number, len: number, level: number, type: OscillatorType = 'sine', drop = 0) {
    if (!midi) return
    const o = ctx.createOscillator(),
      v = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), at)
    if (drop) o.frequency.exponentialRampToValueAtTime(drop, at + len * 0.78)
    v.gain.setValueAtTime(0, at)
    v.gain.linearRampToValueAtTime(level, at + 0.006)
    v.gain.exponentialRampToValueAtTime(0.0001, at + len)
    o.connect(v).connect(bus)
    o.start(at)
    o.stop(at + len + 0.01)
  }
  return {
    tick(hot: boolean) {
      const now = ctx.currentTime
      if (hot !== fast) {
        fast = hot
        index = 0
      }
      next = Math.max(next, now + 0.01)
      while (next < now + 0.18) {
        const song = fast ? parade : theme === 'race' ? pulse : theme === 'court' ? court : grove,
          bar = Math.floor(index / 8) % song.length,
          k = index % 8
        const root = (fast ? [45, 41, 48, 43] : [48, 43, 45, 41, 48, 43, 41, 43])[bar]
        const lead = song[bar][k],
          beat = 30 / (fast ? 152 : theme === 'race' ? 136 : theme === 'court' ? 124 : 112)
        note(lead, next, 0.37, 0.061, 'triangle')
        if (lead) note(lead + 12, next, 0.11, 0.018)
        if (k % 2 === 0) {
          note(root + (k === 4 ? 7 : 0), next, 0.4, 0.074)
          if (fast || k % 4 === 0) note(49, next, 0.15, 0.095, 'sine', 43)
          if (k % 4 === 2) note(78, next, 0.075, 0.027, 'triangle', 212)
        } else {
          note(root + 19, next, 0.16, 0.032, 'triangle')
          note(105, next, 0.045, 0.01, 'square', 1100)
        }
        if (fast) note(root + 24 + (k % 2 ? 7 : 0), next + beat / 2, 0.105, 0.024, 'triangle')
        next += beat
        index++
      }
    },
    stop() {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
      setTimeout(() => bus.disconnect(), 160)
    },
  }
}
