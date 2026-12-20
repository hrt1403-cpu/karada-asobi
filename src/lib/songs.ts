import { AudioQueue } from './audioQueue'
// Song library for リズム スター. Besides the original song, these are NEW instrumental arrangements of
// public-domain melodies (composers long deceased / traditional): Twinkle Twinkle Little Star (French
// traditional), かえるのうた (German folk melody), Jingle Bells (J. Pierpont, 1857), Ode to Joy
// (Beethoven, 1824). No recordings or lyrics are used — every sound is synthesised in the browser.
import { buildChart as originalChart, Song as OriginalSong, type Note, type Playable } from './music'

export type Style = 'gentle' | 'bounce' | 'jingle' | 'march'
export interface SongDef {
  id: string; title: string; titleEn: string; level: 1 | 2 | 3; bpm: number; color: string
  style?: Style; melody?: string; chords?: string[]; loops?: number; minLen?: number
}

export const SONGS: SongDef[] = [
  {
    id: 'twinkle', title: 'きらきらぼし', titleEn: 'Twinkle Twinkle', level: 1, bpm: 96, color: '#3D8BFF', style: 'gentle', loops: 2, minLen: 1,
    melody: 'C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2 G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2 G5:1 G5:1 F5:1 F5:1 E5:1 E5:1 D5:2 C5:1 C5:1 G5:1 G5:1 A5:1 A5:1 G5:2 F5:1 F5:1 E5:1 E5:1 D5:1 D5:1 C5:2',
    chords: ['C', 'C', 'F', 'C', 'F', 'C', 'G', 'C', 'C', 'F', 'C', 'G', 'C', 'F', 'C', 'G', 'C', 'C', 'F', 'C', 'F', 'C', 'G', 'C'],
  },
  {
    id: 'kaeru', title: 'かえるのうた', titleEn: 'Frog Song', level: 1, bpm: 104, color: '#22C55E', style: 'bounce', loops: 3, minLen: 1,
    melody: 'C5:1 D5:1 E5:1 F5:1 E5:1 D5:1 C5:2 E5:1 F5:1 G5:1 A5:1 G5:1 F5:1 E5:2 C5:2 C5:2 C5:2 C5:2 C5:0.5 C5:0.5 D5:0.5 D5:0.5 E5:0.5 E5:0.5 F5:0.5 F5:0.5 E5:1 D5:1 C5:2',
    chords: ['C', 'F', 'G', 'C', 'C', 'F', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'F', 'G', 'C'],
  },
  {
    id: 'jingle', title: 'ジングルベル', titleEn: 'Jingle Bells', level: 2, bpm: 116, color: '#EF4444', style: 'jingle', loops: 2, minLen: 1,
    melody: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4 F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4 F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 G5:1 G5:1 F5:1 D5:1 C5:4',
    chords: ['C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'D', 'D', 'G', 'G', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C'],
  },
  {
    id: 'joy', title: 'よろこびのうた', titleEn: 'Ode to Joy', level: 2, bpm: 108, color: '#F59E0B', style: 'march', loops: 2, minLen: 0.75,
    melody: 'E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 E5:1.5 D5:0.5 D5:2 E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 D5:1.5 C5:0.5 C5:2 D5:1 D5:1 E5:1 C5:1 D5:1 E5:0.5 F5:0.5 E5:1 C5:1 D5:1 E5:0.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 G4:2 E5:1 E5:1 F5:1 G5:1 G5:1 F5:1 E5:1 D5:1 C5:1 C5:1 D5:1 E5:1 D5:1.5 C5:0.5 C5:2',
    chords: ['C', 'C', 'G', 'G', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'C', 'G', 'C', 'G', 'C', 'G', 'C', 'C', 'G', 'C', 'C', 'G', 'G', 'C', 'C', 'G', 'C'],
  },
  { id: 'starry', title: 'スターリー パーティー', titleEn: 'Starry Party (original)', level: 3, bpm: 104, color: '#9B5CFF' },
]

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const midi = (n: string) => 12 * (Number(n.slice(-1)) + 1) + NOTE[n[0]] + (n[1] === '#' ? 1 : 0)
type Ev = { beat: number; midi: number; len: number }
function parse(mel: string): { evs: Ev[]; beats: number } {
  let b = 0
  const evs: Ev[] = []
  for (const tok of mel.trim().split(/\s+/)) {
    const [n, l] = tok.split(':'); const len = Number(l)
    if (n !== 'R') evs.push({ beat: b, midi: midi(n), len })
    b += len
  }
  return { evs, beats: b }
}
const CHORD: Record<string, number[]> = { C: [48, 52, 55], F: [53, 57, 60], G: [43, 47, 50], Am: [45, 48, 52], D: [50, 54, 57] }
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
const INTRO_BARS = 2

/** Arrangement engine for the public-domain melodies: count-in, drums by style, bass, pad, melody. */
class ArrangedSong implements Playable {
  private queue = new AudioQueue()
  private bus: GainNode
  private noise: AudioBuffer
  private evs: Ev[]
  private loopBeats: number
  start = 0
  constructor(private ctx: AudioContext, out: AudioNode, private def: SongDef) {
    this.bus = ctx.createGain(); this.bus.gain.value = def.style === 'gentle' ? 0.62 : 0.42; this.bus.connect(out)
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = n.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.noise = n
    const p = parse(def.melody!); this.evs = p.evs; this.loopBeats = p.beats
  }
  get beat() { return 60 / this.def.bpm }
  get length() { return (INTRO_BARS * 4 + this.loopBeats * (this.def.loops ?? 1) + 4) * this.beat }
  now() { return this.ctx.currentTime - this.start }

  private env(t: number, dur: number, peak: number, attack = 0.005, dest: AudioNode = this.bus) {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    g.connect(dest); return g
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number, peak: number, attack?: number, slideTo?: number, lowpass?: number) {
    this.queue.add(t,()=>{
      const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t)
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.8)
      let node: AudioNode = o
      if (lowpass) { const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lowpass; o.connect(lp); node = lp }
      node.connect(this.env(t, dur, peak, attack)); o.start(t); o.stop(t + dur + 0.05)
    })
  }
  private hit(t: number, dur: number, peak: number, type: BiquadFilterType, freq: number) {
    this.queue.add(t,()=>{
      const s = this.ctx.createBufferSource(); s.buffer = this.noise
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq
      s.connect(f).connect(this.env(t, dur, peak, 0.002)); s.start(t); s.stop(t + dur + 0.05)
    })
  }
  private kick(t: number, v = 0.9) { this.osc('sine', 150, t, 0.28, v, 0.003, 45) }
  private snare(t: number) { this.hit(t, 0.16, 0.33, 'bandpass', 1800); this.osc('triangle', 220, t, 0.1, 0.18) }
  private clap(t: number) { for (const d of [0, 0.012, 0.024]) this.hit(t + d, 0.09, 0.24, 'bandpass', 1300) }
  private hat(t: number, v = 0.1) { this.hit(t, 0.04, v, 'highpass', 7500) }
  private sleigh(t: number) { for (const d of [0, 0.03]) this.hit(t + d, 0.07, 0.09, 'highpass', 9000) }

  private melodyNote(t: number, m: number, len: number, loop: number) {
    const dur = len * this.beat * 0.92, st = this.def.style
    if (st === 'gentle') { // music box
      this.osc('triangle', hz(m), t, Math.max(0.5, dur * 1.4), 0.16, 0.004)
      this.osc('sine', hz(m + 12), t, Math.max(0.4, dur), 0.07, 0.004)
      if (loop > 0) this.osc('sine', hz(m - 12), t, dur, 0.06, 0.01)
    } else if (st === 'bounce') { // marimba + soft square
      this.osc('sine', hz(m), t, Math.min(0.45, dur), 0.2, 0.003)
      this.osc('square', hz(m), t, dur, 0.04, 0.01, undefined, 2200)
    } else if (st === 'jingle') { // bells
      this.osc('triangle', hz(m), t, Math.max(0.35, dur), 0.17, 0.003)
      this.osc('sine', hz(m) * 2.76, t, 0.25, 0.04, 0.002)
      if (loop > 0) this.osc('triangle', hz(m + 12), t, dur * 0.8, 0.06, 0.003)
    } else { // march: brass-ish
      this.osc('sawtooth', hz(m), t, dur, 0.1, 0.03, undefined, 1800)
      if (loop > 0) this.osc('sawtooth', hz(m - 12), t, dur, 0.06, 0.03, undefined, 1200)
    }
  }

  play(delay = 0.3) {
    const B = this.beat, st = this.def.style
    this.start = this.ctx.currentTime + delay
    // count-in: soft kicks, then 4 claps
    for (let b = 0; b < 4; b++) { this.kick(this.start + b * B, 0.5); this.clap(this.start + (4 + b) * B) }
    const loops = this.def.loops ?? 1
    const chords = this.def.chords!
    for (let L = 0; L < loops; L++) {
      const t0 = this.start + (INTRO_BARS * 4 + L * this.loopBeats) * B
      const bars = this.loopBeats / 4
      for (let bar = 0; bar < bars; bar++) {
        for (let b = 0; b < 4; b++) {
          const t = t0 + (bar * 4 + b) * B
          if (st === 'gentle') { if (b === 0) this.kick(t, 0.45); this.hat(t, 0.05); this.hat(t + B / 2, 0.04) }
          if (st === 'bounce') { if (b % 2 === 0) this.kick(t); else this.clap(t); this.hat(t + B / 2, 0.09) }
          if (st === 'jingle') { if (b % 2 === 0) this.kick(t); else this.snare(t); this.sleigh(t); this.sleigh(t + B / 2) }
          if (st === 'march') { if (b % 2 === 0) this.kick(t); else this.snare(t); if (L > 0) this.hat(t + B / 2, 0.08) }
          const ch = CHORD[chords[bar * 2 + (b < 2 ? 0 : 1)]] ?? CHORD.C
          // bass
          if (st === 'bounce') this.osc('triangle', hz(ch[0] - 12 + (b % 2 ? 7 : 0)), t, B * 0.8, 0.3, 0.01)
          else if (st === 'gentle') { if (b % 2 === 0) this.osc('sine', hz(ch[0] - 12), t, B * 1.8, 0.28, 0.02) }
          else this.osc('triangle', hz(ch[0] - 12), t, B * 0.85, 0.3, 0.01)
          // pad (two chords per bar)
          if (b % 2 === 0) for (const m of ch) this.osc(st === 'gentle' ? 'sine' : 'sawtooth', hz(m + 12), t, 2 * B * 0.95, st === 'gentle' ? 0.05 : 0.025, 0.15, undefined, st === 'gentle' ? undefined : 1500)
        }
      }
      for (const e of this.evs) this.melodyNote(t0 + e.beat * B, e.midi, e.len, L)
    }
    // ending chord
    const tEnd = this.start + (INTRO_BARS * 4 + loops * this.loopBeats) * B
    for (const m of [60, 64, 67, 72]) this.osc('triangle', hz(m), tEnd, 3 * B, 0.16, 0.01)
    this.kick(tEnd); this.hat(tEnd, 0.15)
    this.queue.start(this.ctx)
  }
  stop() {
    this.queue.stop()
    const g = this.bus.gain, t = this.ctx.currentTime
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.15)
    setTimeout(() => this.bus.disconnect(), 300)
  }
}

export function makeSong(def: SongDef, ctx: AudioContext, out: AudioNode): Playable {
  return def.melody ? new ArrangedSong(ctx, out, def) : new OriginalSong(ctx, out)
}

/**
 * The chart follows the MELODY, so you catch the tune. Short notes are left out on easy songs; high
 * notes go to the upper spots and low ones to the middle; repeated pitches stay on the same side;
 * phrase starts in the last loop are "doubles" (both hands).
 */
export function chartFor(def: SongDef): Note[] {
  if (!def.melody) return originalChart()
  const { evs, beats } = parse(def.melody)
  const B = 60 / def.bpm
  const lo = Math.min(...evs.map(e => e.midi)), hi = Math.max(...evs.map(e => e.midi))
  const out: Note[] = []
  let side = 0, prevMidi = -1, lastT = -9
  const loops = def.loops ?? 1
  for (let L = 0; L < loops; L++) {
    for (const e of evs) {
      if (e.len < (def.minLen ?? 1) && e.beat % 1 !== 0) continue
      const t = (INTRO_BARS * 4 + L * beats + e.beat) * B
      if (t - lastT < (def.level === 1 ? 0.5 : 0.36)) continue
      if (e.midi !== prevMidi) side = 1 - side
      prevMidi = e.midi; lastT = t
      const high = (e.midi - lo) / Math.max(1, hi - lo) > 0.55
      const phraseStart = e.beat % 16 === 0
      if (phraseStart && L === loops - 1 && def.level >= 1) {
        out.push({ t, lane: high ? 0 : 2, double: true }, { t, lane: high ? 1 : 3, double: true })
      } else {
        const lane = e.midi === hi && def.level > 1 ? 4 : high ? side : 2 + side
        out.push({ t, lane })
      }
    }
  }
  return out
}
