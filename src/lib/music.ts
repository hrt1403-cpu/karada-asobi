import { AudioQueue } from './audioQueue'
// An original, kid-friendly song synthesised with WebAudio (no recorded or copyrighted music).
// I–vi–IV–V in C major, pentatonic melody, 104 BPM, 28 bars (~65 s). Everything is scheduled on the
// AudioContext clock, and the game reads that same clock, so notes stay in sync with the music.

export const BPM = 104
export const BEAT = 60 / BPM
export const BARS = 28

type Ev = [number, number, number] // [beat in bar, midi, length in beats]
const M: Ev[][] = [
  [[0, 76, 1], [1, 79, 1], [2, 81, 0.5], [2.5, 79, 0.5], [3, 76, 1]],
  [[0, 74, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 72, 1.5], [3.5, 74, 0.5]],
  [[0, 72, 0.5], [0.5, 74, 0.5], [1, 76, 1], [2, 79, 1], [3, 81, 1]],
  [[0, 84, 1.5], [1.5, 81, 0.5], [2, 79, 1], [3, 76, 1]],
]
const CHORDS = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]] // C Am F G
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export type Section = 'intro' | 'A' | 'B' | 'C' | 'outro'
export function sectionOf(bar: number): Section {
  return bar < 2 ? 'intro' : bar < 10 ? 'A' : bar < 18 ? 'B' : bar < 26 ? 'C' : 'outro'
}

/** Anything the rhythm game can play: a clock (seconds since start), its beat length and total length. */
export interface Playable { play(delay?: number): void; stop(): void; now(): number; readonly length: number; readonly beat: number }

/** The original song “Starry Party”. */
export class Song implements Playable {
  private queue = new AudioQueue()
  private bus: GainNode
  private noise: AudioBuffer
  start = 0
  constructor(private ctx: AudioContext, out: AudioNode) {
    this.bus = ctx.createGain()
    this.bus.gain.value = 0.42 // headroom: the busiest chorus bars stay below clipping
    this.bus.connect(out)
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
    const d = n.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.noise = n
  }
  get length() { return BARS * 4 * BEAT }
  get beat() { return BEAT }
  /** seconds since the song started (negative before it starts) */
  now() { return this.ctx.currentTime - this.start }

  private env(t: number, dur: number, peak: number, attack = 0.005) {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    g.connect(this.bus)
    return g
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number, peak: number, attack?: number, slideTo?: number) {
    this.queue.add(t,()=>{
      const o = this.ctx.createOscillator()
      o.type = type; o.frequency.setValueAtTime(f, t)
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.8)
      o.connect(this.env(t, dur, peak, attack)); o.start(t); o.stop(t + dur + 0.05)
    })
  }
  private hit(t: number, dur: number, peak: number, filter: BiquadFilterType, freq: number) {
    this.queue.add(t,()=>{
      const s = this.ctx.createBufferSource(); s.buffer = this.noise
      const f = this.ctx.createBiquadFilter(); f.type = filter; f.frequency.value = freq
      s.connect(f).connect(this.env(t, dur, peak, 0.002)); s.start(t); s.stop(t + dur + 0.05)
    })
  }
  kick(t: number) { this.osc('sine', 150, t, 0.28, 0.9, 0.003, 45) }
  snare(t: number) { this.hit(t, 0.16, 0.35, 'bandpass', 1800); this.osc('triangle', 220, t, 0.1, 0.2) }
  hat(t: number, open = false) { this.hit(t, open ? 0.15 : 0.04, 0.12, 'highpass', 7000) }
  clap(t: number) { for (const d of [0, 0.012, 0.024]) this.hit(t + d, 0.09, 0.25, 'bandpass', 1300) }

  /** schedule the whole song, starting `delay` seconds from now */
  play(delay = 0.15) {
    const c = this.ctx
    this.start = c.currentTime + delay
    for (let bar = 0; bar < BARS; bar++) {
      const sec = sectionOf(bar)
      const t0 = this.start + bar * 4 * BEAT
      const chord = CHORDS[bar % 4]
      // drums
      for (let b = 0; b < 4; b++) {
        const t = t0 + b * BEAT
        if (sec === 'intro' && bar === 1) { this.clap(t) } // count-in: 1, 2, 3, 4
        if (b === 0 || b === 2) this.kick(t)
        if (sec !== 'intro' && (b === 1 || b === 3)) this.snare(t)
        if (sec === 'C' && b === 2) this.kick(t + BEAT / 2)
        if (sec !== 'intro') { this.hat(t, sec === 'C' && b === 3); if (sec !== 'A') this.hat(t + BEAT / 2) }
      }
      // bass
      if (sec !== 'outro' || bar === 26) for (let b = 0; b < 4; b++) {
        const t = t0 + b * BEAT
        this.osc('triangle', hz(chord[0] - 12), t, BEAT * 0.9, 0.35, 0.01)
        if (sec === 'C') this.osc('triangle', hz(chord[0]), t + BEAT / 2, BEAT * 0.4, 0.22, 0.01)
      }
      // chord pad (soft)
      if (sec !== 'intro') for (const m of chord) this.osc('sawtooth', hz(m + 12), t0, 4 * BEAT * 0.95, sec === 'C' ? 0.045 : 0.03, 0.25)
      // melody
      if (sec === 'A' || sec === 'B' || sec === 'C') {
        const idx = sec === 'A' ? [0, 1, 0, 2] : sec === 'B' ? [2, 3, 0, 1] : [3, 2, 3, 0]
        for (const [b, m, len] of M[idx[bar % 4]]) {
          const t = t0 + b * BEAT
          this.osc('square', hz(m), t, len * BEAT * 0.9, 0.09, 0.01)
          if (sec === 'C') this.osc('triangle', hz(m + 12), t, len * BEAT * 0.9, 0.07, 0.01)
        }
      }
      if (bar === BARS - 1) { // final chord
        for (const m of [60, 64, 67, 72]) this.osc('triangle', hz(m), t0, 3 * BEAT, 0.18, 0.01)
        this.kick(t0); this.hat(t0, true)
      }
    }
    this.queue.start(this.ctx)
  }
  stop() {
    this.queue.stop()
    const g = this.bus.gain
    g.cancelScheduledValues(this.ctx.currentTime)
    g.setValueAtTime(g.value, this.ctx.currentTime)
    g.linearRampToValueAtTime(0, this.ctx.currentTime + 0.15)
    setTimeout(() => this.bus.disconnect(), 300)
  }
}

/** The note chart: when each star arrives and in which lane. Easier at the start, busier in the chorus. */
export interface Note { t: number; lane: number; double?: boolean }
export const LANES = 6 // 0 left-high, 1 right-high, 2 left-mid, 3 right-mid, 4 top-centre, 5 centre
export function buildChart(): Note[] {
  const notes: Note[] = []
  let alt = 0
  for (let bar = 2; bar < BARS; bar++) {
    const sec = sectionOf(bar)
    const at = (b: number) => (bar * 4 + b) * BEAT
    if (sec === 'A') for (const b of [0, 2]) { notes.push({ t: at(b), lane: [2, 3, 0, 1][alt % 4] }); alt++ }
    if (sec === 'B') for (let b = 0; b < 4; b++) { notes.push({ t: at(b), lane: [0, 1, 2, 3, 4, 5][(alt + (bar % 2)) % 6] }); alt++ }
    if (sec === 'C') {
      notes.push({ t: at(0), lane: 0, double: true }); notes.push({ t: at(0), lane: 1, double: true })
      for (const b of [1, 2, 3]) { notes.push({ t: at(b), lane: [2, 3, 4][(alt++) % 3] }) }
      if (bar % 2) notes.push({ t: at(3.5), lane: 5 })
    }
    if (sec === 'outro' && bar === 26) for (const b of [0, 2]) { notes.push({ t: at(b), lane: 0, double: true }); notes.push({ t: at(b), lane: 1, double: true }) }
    if (sec === 'outro' && bar === 27) { notes.push({ t: at(0), lane: 2, double: true }); notes.push({ t: at(0), lane: 3, double: true }) }
  }
  return notes
}
