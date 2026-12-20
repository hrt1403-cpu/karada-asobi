/**
 * Pose judging. Pure functions + a small stateful tracker — no DOM, so it is unit-tested with synthetic poses.
 *
 * Coordinates: MediaPipe gives landmarks normalised to the *unmirrored* camera frame (0..1 in x and y).
 * We convert to pixels (x*w, y*h) so distances are isotropic, then divide every distance by a body
 * scale (shoulder width S, face width E) so thresholds work for small children, adults, near or far.
 *
 * Left/right: Pose landmark 15 is always the person's anatomical LEFT wrist, regardless of how the
 * preview is mirrored, so "Raise your right hand" checks landmark 16. Mirroring is display-only.
 */
import type { ActionId } from '../data/actions'

export interface LM { x: number; y: number; z?: number; visibility?: number }
export interface P { x: number; y: number; v: number }

export const IDX = {
  nose: 0, eyeL: 2, eyeR: 5, eyeOutL: 3, eyeOutR: 6, earL: 7, earR: 8, mouthL: 9, mouthR: 10,
  shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, piL: 17, piR: 18, inL: 19, inR: 20, thL: 21, thR: 22,
  hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28,
} as const

const VIS = 0.5
const HAND_VIS = 0.3

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) })
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, v: Math.min(a.v, b.v) })
const ok = (...ps: P[]) => ps.every(p => p.v >= VIS)

export interface Body {
  p: P[]
  S: number // shoulder width (px)
  E: number // face width (px)
  /** hand contact candidates per side (pose-only estimate, extrapolated fingertip) */
  handL: P[]
  handR: P[]
  /** extrapolated fingertips (pose only) */
  tips: P[]
  /** one entry per detected hand: fingertips + whole-hand points (Hand Landmarker if available, else Pose) */
  handSets: HandSet[]
  /** true when handSets come from Hand Landmarker (precise fingertips) */
  fineHands: boolean
  hasFace: boolean
  hasUpper: boolean
  hasLegs: boolean
}

export function toPx(lm: LM[], w: number, h: number): P[] {
  return lm.map(l => ({ x: l.x * w, y: l.y * h, v: l.visibility ?? 1 }))
}

function handCandidates(wr: P, ix: P, th: P, pi: P): P[] {
  const out: P[] = []
  if (wr.v < HAND_VIS) return out
  const knuckle = mid(ix, pi)
  // pose "index" is near the knuckles; the fingertip sits further out along wrist->index
  const tip: P = { x: ix.x + (ix.x - wr.x) * 0.7, y: ix.y + (ix.y - wr.y) * 0.7, v: Math.min(ix.v, wr.v) }
  for (const c of [tip, ix, th, knuckle]) if (c.v >= HAND_VIS) out.push(c)
  return out
}

export interface HandSet {
  /** EXTENDED fingertips only — a curled finger resting on the cheek is not "touching" with its tip */
  tips: P[]
  /** palm centre (a flat hand on the cheek / over the ear touches with the palm) */
  palm: P | null
}

/** Hand Landmarker output (21 points per hand, normalised) -> per-hand contact points in px */
export function handsFromLandmarker(hands: LM[][], w: number, h: number): HandSet[] {
  const out: HandSet[] = []
  for (const hand of hands) {
    const q = toPx(hand, w, h).map(p => ({ ...p, v: 1 }))
    if (q.length < 21) continue
    const wr = q[0]
    const palm = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + q[i].x / 5, y: a.y + q[i].y / 5, v: 1 }), { x: 0, y: 0, v: 1 })
    const palmLen = dist(wr, q[9])
    const tips: P[] = []
    // fingers: tip farther from the wrist than the middle joint => extended
    for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (dist(wr, q[tip]) > dist(wr, q[pip]) * 1.12) tips.push(q[tip])
    // thumb: counts only when held away from the index knuckle
    if (dist(q[4], q[5]) > 0.6 * palmLen) tips.push(q[4])
    out.push({ tips, palm })
  }
  return out
}

function poseHandSet(wr: P, ix: P, th: P, pi: P): HandSet | null {
  void th
  if (wr.v < HAND_VIS || ix.v < HAND_VIS) return null
  // pose "index" sits around the knuckles; the fingertip is a bit further along wrist->index
  const tip: P = { x: ix.x + (ix.x - wr.x) * 0.5, y: ix.y + (ix.y - wr.y) * 0.5, v: Math.min(ix.v, wr.v) }
  return { tips: [tip], palm: pi.v >= HAND_VIS ? mid(ix, pi) : null }
}

export function analyze(lm: LM[] | undefined, w: number, h: number, hands?: HandSet[]): Body | null {
  if (!lm || lm.length < 29) return null
  const p = toPx(lm, w, h)
  const I = IDX
  const shoulderW = ok(p[I.shL], p[I.shR]) ? dist(p[I.shL], p[I.shR]) : 0
  const earW = p[I.earL].v >= 0.3 && p[I.earR].v >= 0.3 ? dist(p[I.earL], p[I.earR]) : 0
  const eyeW = p[I.eyeOutL].v >= 0.3 && p[I.eyeOutR].v >= 0.3 ? dist(p[I.eyeOutL], p[I.eyeOutR]) * 1.7 : 0
  let E = Math.max(earW, eyeW)
  let S = shoulderW
  if (!S && !E) return null
  // guard against turning sideways (one measure collapses): keep each at least a fraction of the other
  if (!S) S = E * 2
  if (!E) E = S * 0.5
  S = Math.max(S, E * 1.5)
  E = Math.max(E, S * 0.35)
  return {
    p, S, E,
    handL: handCandidates(p[I.wrL], p[I.inL], p[I.thL], p[I.piL]),
    handR: handCandidates(p[I.wrR], p[I.inR], p[I.thR], p[I.piR]),
    tips: [p[I.wrL].v >= HAND_VIS ? handCandidates(p[I.wrL], p[I.inL], p[I.thL], p[I.piL])[0] : undefined,
      p[I.wrR].v >= HAND_VIS ? handCandidates(p[I.wrR], p[I.inR], p[I.thR], p[I.piR])[0] : undefined].filter((x): x is P => !!x),
    handSets: hands?.length ? hands
      : [poseHandSet(p[I.wrL], p[I.inL], p[I.thL], p[I.piL]), poseHandSet(p[I.wrR], p[I.inR], p[I.thR], p[I.piR])].filter((x): x is HandSet => !!x),
    fineHands: !!hands?.length,
    hasFace: p[I.nose].v >= VIS,
    hasUpper: ok(p[I.shL], p[I.shR]),
    hasLegs: ok(p[I.hipL], p[I.hipR], p[I.knL], p[I.knR]),
  }
}

export interface JudgeCtx { scale: number /* 1 = normal, >1 = more forgiving */; standThigh: number }

type Instant = boolean | null // null = can't tell (body part not visible)


const FACE_GROUP: Record<string, string> = { nose: 'nose', mouth: 'mouth', earL: 'ears', earR: 'ears', cheekL: 'cheeks', cheekR: 'cheeks', eyeL: 'eyes', eyeR: 'eyes', chin: 'chin', forehead: 'head' }

function faceParts(b: Body) {
  const p = b.p, I = IDX
  const mouth = mid(p[I.mouthL], p[I.mouthR])
  const eyeMid = mid(p[I.eyeL], p[I.eyeR])
  const down = { x: mouth.x - eyeMid.x, y: mouth.y - eyeMid.y } // face "down" vector (handles head tilt)
  const cheekL = lerp(p[I.mouthL], p[I.earL], 0.45)
  const cheekR = lerp(p[I.mouthR], p[I.earR], 0.45)
  cheekL.y -= b.E * 0.06; cheekR.y -= b.E * 0.06
  return {
    nose: p[I.nose], mouth, earL: p[I.earL], earR: p[I.earR], cheekL, cheekR, eyeL: p[I.eyeL], eyeR: p[I.eyeR],
    chin: { x: mouth.x + down.x * 0.8, y: mouth.y + down.y * 0.8, v: mouth.v },
    forehead: { x: eyeMid.x - down.x * 1.1, y: eyeMid.y - down.y * 1.1, v: eyeMid.v },
  }
}

// Face parts with their own touch radius (× face width E). "point" parts are small and are only
// matched by extended FINGERTIPS; broad parts can also be touched by the palm (hands on the cheeks).
const FACE_R: Record<string, { r: number; point: boolean }> = {
  nose: { r: 0.30, point: true }, mouth: { r: 0.30, point: true }, eyeL: { r: 0.24, point: true }, eyeR: { r: 0.24, point: true },
  cheekL: { r: 0.40, point: false }, cheekR: { r: 0.40, point: false }, earL: { r: 0.40, point: false }, earR: { r: 0.40, point: false },
  chin: { r: 0.30, point: false }, forehead: { r: 0.45, point: false },
}

/**
 * Which face part is this hand touching? Every part gets a score = (closest hand point) / (part radius);
 * the lowest score wins and must be < 1. A finger on the nose scores ~0 for the nose; the curled fingers
 * and palm that end up near the cheek don't count as tips, so it is not mistaken for a cheek touch.
 */
export function touchedPart(b: Body, hs: HandSet, scale = 1): string | null {
  const parts = faceParts(b)
  const slack = scale * (b.fineHands ? 1 : 1.35) // pose-only fingertips are rough estimates
  const minD = (pts: P[], pt: P) => pts.reduce((m, c) => Math.min(m, dist(c, pt)), Infinity)
  // an OPEN hand (3+ fingers out) touches with the palm — its fingertips just happen to reach the
  // eyes / forehead — so for an open hand the fingertips count for less
  const open = hs.tips.length >= 3 && !!hs.palm
  const scores: [string, number][] = []
  for (const [k, pt] of Object.entries(parts)) scores.push([k, (minD(hs.tips, pt) / (FACE_R[k].r * b.E * slack)) * (open ? 1.8 : 1)])
  // a POINTING hand (1–2 fingers out) with a fingertip clearly on the nose or mouth shows the intent:
  // then its palm, which inevitably lies over the cheek or ear, counts for less. A flat hand
  // (palm on the cheek, fingers up by the eyes) is not pointing.
  const pointing = hs.tips.length <= 2 && scores.some(([k, sc]) => (k === 'nose' || k === 'mouth') && sc < 0.8)
  if (hs.palm) for (const [k, pt] of Object.entries(parts)) {
    if (FACE_R[k].point) continue
    const sc = (dist(hs.palm, pt) / (FACE_R[k].r * b.E * slack)) * (pointing ? 2.5 : 1)
    scores.push([k, sc])
  }
  let best: string | null = null, bs = Infinity
  for (const [k, sc] of scores) if (sc < bs) { bs = sc; best = k }
  return best && bs < 1 ? FACE_GROUP[best] : null
}

function touchesFace(b: Body, group: string, ctx: JudgeCtx): boolean {
  return b.handSets.some(hs => touchedPart(b, hs, ctx.scale) === group)
}

function headGeom(b: Body) {
  const p = b.p, I = IDX
  const eyeY = (p[I.eyeL].y + p[I.eyeR].y) / 2
  const cx = p[I.earL].v > 0.3 && p[I.earR].v > 0.3 ? (p[I.earL].x + p[I.earR].x) / 2 : p[I.nose].x
  return { eyeY, cx, topY: eyeY - 0.85 * b.E }
}

function allHand(b: Body) { return [...b.handL, ...b.handR] }

/** Instantaneous yes / no / unknown for every action. */
export function instant(b: Body, id: ActionId, ctx: JudgeCtx): Instant {
  const p = b.p, I = IDX, S = b.S, E = b.E, k = ctx.scale
  const shY = (p[I.shL].y + p[I.shR].y) / 2
  switch (id) {
    case 'head': {
      if (!b.hasFace) return null
      const g = headGeom(b)
      // a hand point resting on the head, with the wrist at head height (not stretched above it)
      const on = (cands: P[], wr: P) => wr.v >= 0.3 && wr.y > g.topY - 0.3 * E && wr.y < shY &&
        cands.some(c => c.y < g.eyeY - 0.1 * E && dist(c, { x: g.cx, y: g.topY + 0.25 * E }) < 0.95 * E * k)
      return on(b.handL, p[I.wrL]) || on(b.handR, p[I.wrR])
    }
    case 'nose': case 'mouth': case 'ears': case 'cheeks': {
      if (!b.hasFace) return null
      return touchesFace(b, id, ctx)
    }
    case 'shoulders': {
      if (!b.hasUpper) return null
      const mouthY = b.hasFace ? (p[I.mouthL].y + p[I.mouthR].y) / 2 : -Infinity
      const r = 0.48 * S * k
      const cands = [...b.tips, ...b.handL.slice(-1), ...b.handR.slice(-1)] // fingertips + knuckles
      return cands.some(c => c.y > mouthY + 0.45 * E && (dist(c, p[I.shL]) < r || dist(c, p[I.shR]) < r))
    }
    case 'tummy': {
      if (!b.hasUpper) return null
      const shM = mid(p[I.shL], p[I.shR])
      const hipOk = p[I.hipL].v >= 0.4 && p[I.hipR].v >= 0.4
      const tummy = hipOk ? lerp(shM, mid(p[I.hipL], p[I.hipR]), 0.62) : { x: shM.x, y: shM.y + 1.3 * S, v: 1 }
      const r = 0.55 * S * k
      return allHand(b).some(c => c.y > shY + 0.45 * S && dist(c, tummy) < r)
    }
    case 'knees': {
      if (!ok(p[I.knL]) && !ok(p[I.knR])) return null
      const r = 0.6 * S * k
      return allHand(b).some(c => (ok(p[I.knL]) && dist(c, p[I.knL]) < r) || (ok(p[I.knR]) && dist(c, p[I.knR]) < r))
    }
    case 'rightHand': case 'leftHand': case 'bothHands': {
      if (!b.hasUpper || p[I.wrL].v < 0.3 && p[I.wrR].v < 0.3) return null
      // "raised" = wrist above the top of the head, or clearly above the shoulder and away from the head
      // (so a hand resting ON the head is not a raised hand)
      const g = b.hasFace ? headGeom(b) : null
      const slack = 0.15 * S * (k - 1)
      const up = (w: P, sh: P) => w.v >= 0.3 && (g
        ? w.y < g.topY - 0.2 * E + slack || (w.y < sh.y - 0.6 * S + slack && Math.abs(w.x - g.cx) > 1.15 * E)
        : w.y < sh.y - 0.9 * S + slack)
      const down = (w: P, sh: P) => w.v < 0.3 || w.y > sh.y - 0.25 * S
      const L = up(p[I.wrL], p[I.shL]), R = up(p[I.wrR], p[I.shR])
      if (id === 'bothHands') return L && R
      if (id === 'rightHand') return R && down(p[I.wrL], p[I.shL])
      return L && down(p[I.wrR], p[I.shR])
    }
    case 'armsOut': {
      if (!b.hasUpper || !ok(p[I.wrL], p[I.wrR])) return null
      const side = Math.sign(p[I.shL].x - p[I.shR].x) // which image direction is the person's left
      const out = (w: P, sh: P, s: number) => (w.x - sh.x) * s > 0.85 * S / k && Math.abs(w.y - sh.y) < 0.75 * S * k
      return out(p[I.wrL], p[I.shL], side) && out(p[I.wrR], p[I.shR], -side)
    }
    case 'squat': {
      if (!b.hasLegs) return null
      const thigh = ((p[I.knL].y - p[I.hipL].y) + (p[I.knR].y - p[I.hipR].y)) / 2 / S
      const ref = ctx.standThigh > 0.75 ? ctx.standThigh : 1.25
      return thigh < Math.max(0.38, ref * 0.52) * k
    }
    case 'oneLeg': {
      if (!b.hasLegs) return null
      const ankles = ok(p[I.anL], p[I.anR])
      const ad = ankles ? Math.abs(p[I.anL].y - p[I.anR].y) / S : 0
      const kd = Math.abs(p[I.knL].y - p[I.knR].y) / S
      return ad > 0.42 / k || kd > 0.38 / k
    }
    case 'clap':
      return null // event-based: handled by the tracker
  }
}

/** compatible pairs: these never count as a "wrong" move for each other (one pose naturally passes through the other) */
const COMPAT: Partial<Record<ActionId, ActionId[]>> = {
  head: ['rightHand', 'leftHand', 'bothHands', 'ears'],
  bothHands: ['rightHand', 'leftHand', 'head'],
  rightHand: ['head'], leftHand: ['head'],
  ears: ['cheeks', 'head'], cheeks: ['ears', 'mouth'],
  knees: ['squat', 'oneLeg'], squat: ['knees'], oneLeg: ['knees'],
  tummy: ['clap'], clap: ['tummy', 'armsOut'], armsOut: ['clap'],
  shoulders: ['cheeks', 'ears'],
}

export type Missing = 'none' | 'person' | 'face' | 'upper' | 'legs'

export interface TrackResult {
  progress: number // 0..1 toward success
  done: boolean
  wrong: ActionId | null
  missing: Missing
  claps: number
}

/** Stateful per-question tracker: hold timers, debounce, clap events, squat calibration. */
export class Tracker {
  private held = 0
  private lastT = 0
  private miss = 0
  private others = new Map<ActionId, number>()
  private clapArmed = false
  private clapTimes: number[] = []
  private standThigh = 0
  private wrongCooldownUntil = 0
  constructor(public target: ActionId, public holdSec: number, public distractors: ActionId[], public scale = 1) {}

  reset(target: ActionId, holdSec: number, distractors: ActionId[]) {
    this.target = target; this.holdSec = holdSec; this.distractors = distractors
    this.held = 0; this.miss = 0; this.others.clear(); this.clapArmed = false; this.clapTimes = []
    this.wrongCooldownUntil = 0
  }

  update(b: Body | null, t: number): TrackResult {
    const dt = this.lastT ? Math.min(0.2, Math.max(0, (t - this.lastT) / 1000)) : 0
    this.lastT = t
    const res: TrackResult = { progress: 0, done: false, wrong: null, missing: 'none', claps: this.clapTimes.length }
    if (!b) { res.missing = 'person'; this.decay(dt); res.progress = this.prog(); return res }
    // learn this child's standing thigh length (for squat) from upright frames; decays slowly
    if (b.hasLegs) {
      const p = b.p, I = IDX
      const th = ((p[I.knL].y - p[I.hipL].y) + (p[I.knR].y - p[I.hipR].y)) / 2 / b.S
      this.standThigh = Math.max(th, this.standThigh * (1 - dt * 0.02))
    }
    const ctx: JudgeCtx = { scale: this.scale, standThigh: this.standThigh }

    if (this.target === 'clap') {
      const c = this.clap(b, t)
      res.claps = c
      res.progress = Math.min(1, c / 2)
      res.done = c >= 2
      if (!b.hasUpper) res.missing = 'upper'
      return res
    }

    const ok = instant(b, this.target, ctx)
    if (ok === null) {
      res.missing = needsLegs(this.target) ? 'legs' : faceTarget(this.target) ? 'face' : 'upper'
      this.decay(dt)
    } else if (ok) {
      this.held += dt; this.miss = 0
    } else {
      this.miss += dt
      // brief dropouts (jitter) don't reset progress; hands near the face flicker more, so allow longer
      if (this.miss > (faceTarget(this.target) ? 0.3 : 0.18)) this.decay(dt)
    }
    res.progress = this.prog()
    res.done = this.held >= this.holdSec

    // gentle "almost!" when a different pose from this stage is clearly held
    if (!res.done && t > this.wrongCooldownUntil && this.held < 0.1) {
      for (const d of this.distractors) {
        if (d === this.target || d === 'clap' || COMPAT[this.target]?.includes(d)) continue
        const v = instant(b, d, ctx)
        const h = v ? (this.others.get(d) ?? 0) + dt : 0
        this.others.set(d, h)
        if (h > 1.1) { res.wrong = d; this.wrongCooldownUntil = t + 5000; this.others.clear(); break }
      }
    }
    return res
  }

  private prog() { return this.holdSec <= 0 ? 0 : Math.min(1, this.held / this.holdSec) }
  private decay(dt: number) { this.held = Math.max(0, this.held - dt * 2) }

  private clap(b: Body, t: number) {
    const p = b.p, I = IDX
    if (p[I.wrL].v < 0.3 || p[I.wrR].v < 0.3) return this.clapTimes.length
    const cL = mid(p[I.wrL], p[I.inL]), cR = mid(p[I.wrR], p[I.inR])
    const d = dist(cL, cR) / b.S
    const shY = (p[I.shL].y + p[I.shR].y) / 2
    const inFront = cL.y < shY + 2.2 * b.S && cR.y < shY + 2.2 * b.S
    if (d > 0.75) this.clapArmed = true
    if (this.clapArmed && d < 0.38 * this.scale && inFront) {
      this.clapArmed = false
      this.clapTimes.push(t)
    }
    this.clapTimes = this.clapTimes.filter(x => t - x < 3000)
    return this.clapTimes.length
  }
}

export function needsLegs(id: ActionId) { return id === 'knees' || id === 'squat' || id === 'oneLeg' }
export function faceTarget(id: ActionId) { return ['head', 'nose', 'mouth', 'ears', 'cheeks'].includes(id) }

/** Simple exponential smoothing of landmark jitter. */
export class Smoother {
  private prev: LM[] | null = null
  constructor(private a = 0.55) {}
  push(lm: LM[] | undefined): LM[] | undefined {
    if (!lm) { this.prev = null; return undefined }
    if (!this.prev || this.prev.length !== lm.length) { this.prev = lm.map(l => ({ ...l })); return this.prev }
    this.prev = lm.map((l, i) => {
      const q = this.prev![i]
      // Never blend a newly visible joint with its low-confidence hidden position.
      const a = (q.visibility ?? 1) < HAND_VIS ? 1 : this.a
      return { x: q.x + (l.x - q.x) * a, y: q.y + (l.y - q.y) * a, z: l.z, visibility: l.visibility }
    })
    return this.prev
  }
}

/**
 * When a hand covers the face, Pose's guess of where the nose/mouth are drifts toward the hand.
 * Keep the face points from the last frame where no hand was near the face, and move them with the
 * shoulders, so "touch your nose" is judged against where the nose really is.
 */
export class FaceAnchor {
  private cache: { pts: P[]; sx: number; sy: number; t: number } | null = null
  apply(b: Body | null, t: number): Body | null {
    if (!b) return b
    const p = b.p, I = IDX
    const sh = mid(p[I.shL], p[I.shR])
    const faceOk = p[I.nose].v >= VIS && p[I.eyeL].v >= 0.5 && p[I.eyeR].v >= 0.5
    const near = b.handSets.some(hs => [...hs.tips, ...(hs.palm ? [hs.palm] : [])].some(c => dist(c, p[I.nose]) < 1.5 * b.E))
    if (!near && faceOk) {
      this.cache = { pts: p.slice(0, 11).map(q => ({ ...q })), sx: sh.x, sy: sh.y, t }
      return b
    }
    if (near && this.cache && t - this.cache.t < 4000) {
      const dx = sh.v >= VIS ? sh.x - this.cache.sx : 0, dy = sh.v >= VIS ? sh.y - this.cache.sy : 0
      const np = p.slice()
      for (let i = 0; i <= 10; i++) np[i] = { x: this.cache.pts[i].x + dx, y: this.cache.pts[i].y + dy, v: 1 }
      return { ...b, p: np, hasFace: true }
    }
    return b
  }
}
