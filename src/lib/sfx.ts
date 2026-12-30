// Small synthesized sound effects (WebAudio) — no audio files to load.
let ctx: AudioContext | null = null
let master: GainNode | null = null
let vol = 0.8
const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      ctx = new AC({latencyHint:'interactive'})
      const resume = () => {
        if (!document.hidden && ctx && ctx.state!=='running' && ctx.state!=='closed') void ctx.resume().catch(()=>{})
      }
      document.addEventListener('visibilitychange',resume)
      window.addEventListener('pageshow',resume)
      document.addEventListener('pointerdown',resume)
      master = ctx.createGain()
      master.gain.value = vol
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* audio unavailable */ }
}

export function setVolume(v: number) { vol = v; if (master) master.gain.setTargetAtTime(v,master.context.currentTime,.02) }

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.25, slideTo?: number) {
  if (!ctx || !master) return
  const t = ctx.currentTime + at + 0.012
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.02)
}

export const sfx = {
  zap() { tone(760, 0, .17, "triangle", .2, 145); tone(1200, .03, .09, "sine", .09, 460) },
  drive() { [110,165,330,660].forEach((f,i)=>tone(f,i*.045,.23,"triangle",.12)) },
  tap() { tone(660, 0, 0.08, 'triangle', 0.18) },
  success() {
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.07, 0.22, 'triangle', 0.22))
    tone(2093, 0.3, 0.35, 'sine', 0.08)
  },
  sparkle() { [1568, 1976, 2349].forEach((f, i) => tone(f, i * 0.05, 0.15, 'sine', 0.07)) },
  coin() { tone(988, 0, 0.07, 'square', 0.08); tone(1319, 0.07, 0.18, 'square', 0.08) },
  retry() { tone(392, 0, 0.18, 'sine', 0.18, 330); tone(440, 0.16, 0.22, 'sine', 0.15) },
  clap() { tone(1200, 0, 0.05, 'square', 0.05, 300) },
  fanfare() {
    const n = [523.25, 523.25, 523.25, 698.46, 880, 783.99, 1046.5]
    const d = [0.12, 0.12, 0.12, 0.35, 0.2, 0.2, 0.6]
    let t = 0
    n.forEach((f, i) => { tone(f, t, d[i] + 0.05, 'triangle', 0.2); tone(f / 2, t, d[i] + 0.05, 'sine', 0.1); t += d[i] })
  },
  slice() { tone(1600, 0, 0.09, 'sawtooth', 0.05, 260); tone(520, 0.03, 0.12, 'triangle', 0.12, 1100) },
  bigslice() { tone(880, 0, 0.12, 'square', 0.07, 1760); [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.05 + i * 0.05, 0.18, 'triangle', 0.14)) },
  pop() { tone(rand(700, 1100), 0, 0.07, 'sine', 0.22, rand(1600, 2400)); tone(3000, 0, 0.03, 'triangle', 0.05, 900) },
  net() {tone(160,0,.11,'triangle',.28,58); [659,988,1318].forEach((n,i)=>tone(n,.045+i*.065,.21,'sine',.15))},
  punch() { tone(210,0,.14,'sine',.36,51); tone(640,0,.06,'triangle',.18,85); tone(1320,.055,.13,'sine',.085,1600) },
  crack() { tone(1800, 0, 0.05, 'square', 0.18, 400); tone(240, 0, 0.12, 'triangle', 0.3, 90) },
  cheer() { for (let i = 0; i < 14; i++) tone(rand(500, 1300), i * 0.03, 0.5, 'sawtooth', 0.018, rand(600, 1400)) },
  boom() { tone(120, 0, 0.5, 'sine', 0.35, 40); tone(2400, 0.02, 0.25, 'triangle', 0.05, 700) },
  tick() { tone(1200, 0, 0.06, 'square', 0.06) },
  sticker() { tone(880, 0, 0.1, 'triangle', 0.2, 1760); tone(1760, 0.1, 0.25, 'sine', 0.1) },
}

/** shared audio graph for the rhythm game's music (same volume control as the effects) */
export function audioOut(): { ctx: AudioContext; out: GainNode } | null {
  unlockAudio()
  return ctx && master ? { ctx, out: master } : null
}
