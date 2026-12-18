// Face-touch tests with realistic 21-point Hand Landmarker hands (nose vs mouth vs cheeks vs ears),
// including the cases reported from real play: "nose not recognised" and "nose touch counted as cheeks".
import { analyze, FaceAnchor, handsFromLandmarker, instant, Tracker, type LM } from '../src/lib/detect'
import { poses, toLM } from './test-detect'

const W = 480, H = 640
type V = [number, number]
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k]
const norm = (a: V): V => { const n = Math.hypot(a[0], a[1]); return [a[0] / n, a[1] / n] }

/**
 * Build a 21-point hand. u = direction wrist->fingers, v = toward the thumb.
 * shape: 'point' (index out, others curled), 'flat' (all fingers out), 'two' (index+middle out)
 */
function hand(wrist: V, dir: V, shape: 'point' | 'flat' | 'two', E: number, thumbSide = 1): V[] {
  const u = norm(dir), v: V = [-u[1] * thumbSide, u[0] * thumbSide]
  const Lp = 0.5 * E, Lf = 0.42 * E
  const q: V[] = new Array(21)
  q[0] = wrist
  const mcp = (along: number, side: number) => add(add(wrist, u, along * Lp), v, side * Lp)
  const fingers: [number, number, number][] = [[5, 1.0, 0.22], [9, 1.02, 0.02], [13, 0.96, -0.17], [17, 0.86, -0.34]]
  const out = shape === 'flat' ? [true, true, true, true] : shape === 'two' ? [true, true, false, false] : [true, false, false, false]
  fingers.forEach(([i, along, side], k) => {
    const m = mcp(along, side)
    q[i] = m
    const len = Lf * (k === 3 ? 0.75 : 1)
    if (out[k]) { q[i + 1] = add(m, u, len * 0.45); q[i + 2] = add(m, u, len * 0.75); q[i + 3] = add(m, u, len) }
    else { q[i + 1] = add(m, u, len * 0.35); q[i + 2] = add(add(m, u, len * 0.2), [-u[0], -u[1]], 0); q[i + 3] = add(m, u, -0.05 * Lp) } // curled into the palm
  })
  // thumb: tucked for 'point'/'two', out for 'flat'
  q[1] = add(add(wrist, u, 0.25 * Lp), v, 0.3 * Lp)
  q[2] = add(add(wrist, u, 0.45 * Lp), v, 0.5 * Lp)
  q[3] = shape === 'flat' ? add(add(wrist, u, 0.7 * Lp), v, 0.7 * Lp) : add(add(wrist, u, 0.65 * Lp), v, 0.35 * Lp)
  q[4] = shape === 'flat' ? add(add(wrist, u, 0.9 * Lp), v, 0.85 * Lp) : add(add(wrist, u, 0.85 * Lp), v, 0.15 * Lp)
  return q
}
/** place a pointing hand so the index fingertip lands on `target`, arriving along `dir` */
function pointAt(target: V, dir: V, E: number, shape: 'point' | 'two' = 'point', thumbSide = 1) {
  const u = norm(dir), v: V = [-u[1] * thumbSide, u[0] * thumbSide]
  const wrist = add(add(target, u, -(0.5 * E * 1.0 + 0.42 * E)), v, -0.22 * 0.5 * E)
  return hand(wrist, dir, shape, E, thumbSide)
}
/** flat palm with its centre on `target`, fingers pointing along `dir` */
function palmOn(target: V, dir: V, E: number, thumbSide = 1) {
  const u = norm(dir)
  return hand(add(target, u, -0.58 * 0.5 * E), dir, 'flat', E, thumbSide)
}
const toHL = (q: V[]): LM[] => q.map(([x, y]) => ({ x: x / W, y: y / H, z: 0 }))

let pass = 0, fail = 0
const check = (name: string, ok: boolean, info = '') => { if (ok) pass++; else { fail++; console.log('  FAIL', name, info) } }

const ctx = { scale: 1, standThigh: 0.9 }
const FACE = ['nose', 'mouth', 'cheeks', 'ears'] as const
function judge(handsQ: V[][], scale = 1, s = 1) {
  const lm = toLM(poses.stand(s))
  const b = analyze(lm, W, H, handsFromLandmarker(handsQ.map(toHL), W, H))!
  return Object.fromEntries(FACE.map(f => [f, !!instant(b, f, { ...ctx, scale })])) as Record<typeof FACE[number], boolean>
}
const only = (r: Record<string, boolean>, want: string | null) => FACE.every(f => r[f] === (f === want))

// geometry of the synthetic face (scale 1): nose (240,120), mouth (240,140), ears (200/280,115), E = 80
const E = 80
const nose: V = [240, 120], mouth: V = [240, 140]
const cheekL: V = [264.6, 124], cheekR: V = [215.4, 124], earL: V = [280, 115], earR: V = [200, 115]

// --- nose, from many directions, with fingertip noise up to ±0.08E -----------------------------------
const dirs: [string, V][] = [['below', [0.1, -1]], ['below-right', [-0.6, -1]], ['below-left', [0.6, -1]], ['right side', [-1, -0.25]], ['left side', [1, -0.25]]]
for (const [dn, d] of dirs) {
  for (const [ox, oy] of [[0, 0], [5, 0], [-5, 0], [0, -5], [4, 4]] as V[]) {
    for (const shape of ['point', 'two'] as const) {
      const r = judge([pointAt(add(nose, [ox, oy]), d, E, shape)])
      check(`nose ${shape} from ${dn} off(${ox},${oy}) -> nose only`, only(r, 'nose'), JSON.stringify(r))
    }
  }
}
// --- mouth -----------------------------------------------------------------------------------------
for (const [dn, d] of dirs) {
  const r = judge([pointAt(mouth, d, E)])
  check(`mouth from ${dn} -> mouth only`, only(r, 'mouth'), JSON.stringify(r))
}
// --- cheeks: flat palms (fingers up), one or both hands; or one fingertip ------------------------------
check('both palms on cheeks -> cheeks', only(judge([palmOn(cheekL, [0.15, -1], E, -1), palmOn(cheekR, [-0.15, -1], E, 1)]), 'cheeks'))
check('one palm on cheek -> cheeks', only(judge([palmOn(cheekL, [0.1, -1], E, -1)]), 'cheeks'))
for (const [dn, d] of dirs) {
  const r = judge([pointAt(cheekL, d, E)])
  check(`finger on cheek from ${dn} -> cheeks`, only(r, 'cheeks'), JSON.stringify(r))
}
// --- ears: fingertips or palm over the ear ----------------------------------------------------------
check('fingers on both ears -> ears', only(judge([pointAt(earL, [-0.2, -1], E, 'two'), pointAt(earR, [0.2, -1], E, 'two')]), 'ears'))
check('palm over ear -> ears', only(judge([palmOn(earL, [0, -1], E, -1)]), 'ears'))
// --- nothing: hand in front of the chest, hand waving beside the head ------------------------------
check('hand on chest -> none', only(judge([palmOn([240, 230], [0, -1], E)]), null))
check('hand raised beside head -> none', only(judge([palmOn([330, 60], [0, -1], E)]), null))

// --- smaller child further away (scale 0.6) still works -------------------------------------------
{
  const s = 0.6, Es = E * s, c: V = [240, 320], sc = (p: V): V => [(p[0] - c[0]) * s + c[0], (p[1] - c[1]) * s + c[1]]
  check('far child: nose', only(judge([pointAt(sc(nose), [-0.6, -1], Es)], 1, s), 'nose'))
  check('far child: palm cheeks', only(judge([palmOn(sc(cheekL), [0.1, -1], Es, -1)], 1, s), 'cheeks'))
}

// --- occlusion: when the hand covers the face, Pose's nose estimate drifts toward the hand. ----------
// FaceAnchor keeps the last clean face points, so the touch is still judged against the real nose.
{
  const anchor = new FaceAnchor()
  const tr = new Tracker('nose', 0.45, ['nose', 'mouth', 'cheeks', 'ears'])
  let t = 1000, done = false, plainHit = 0
  for (let i = 0; i < 15; i++) { anchor.apply(analyze(toLM(poses.stand()), W, H), t); t += 33 } // clean frames
  const hs = handsFromLandmarker([toHL(pointAt(nose, [-0.6, -1], E))], W, H)
  for (let i = 0; i < 30; i++) {
    const lm = toLM(poses.stand())
    // drift: face points pulled 0.3E down-right toward the hand, nose visibility drops
    for (const k of [0, 1, 2, 3, 4, 5, 6, 9, 10]) { lm[k].x += 18 / W; lm[k].y += 22 / H; lm[k].visibility = 0.45 }
    const raw = analyze(lm, W, H, hs)!
    if (instant(raw, 'nose', ctx)) plainHit++
    const r = tr.update(anchor.apply(raw, t), t); t += 33
    if (r.done) { done = true; break }
  }
  check('occluded nose without anchor fails (shows the old bug)', plainHit === 0)
  check('occluded nose WITH face anchor succeeds', done)
}

// --- jittery hand detection near the face (hand lost every 3rd frame) still completes --------------
{
  const tr = new Tracker('nose', 0.45, [])
  const hs = handsFromLandmarker([toHL(pointAt(nose, [0, -1], E))], W, H)
  let t = 0, done = false
  for (let i = 0; i < 40 && !done; i++) {
    const b = analyze(toLM(poses.stand()), W, H, i % 3 === 2 ? [] : hs)
    done = tr.update(b, (t += 33)).done
  }
  check('flickering hand detection: nose still completes', done)
}

// --- random jitter on every hand point (±0.06E) from random directions: measure rates ---------------
{
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const jit = (q: V[]) => q.map(([x, y]): V => [x + (rnd() - 0.5) * 0.12 * E, y + (rnd() - 0.5) * 0.12 * E])
  const N = 400
  let noseOk = 0, noseAsCheek = 0, cheekOk = 0, cheekAsNose = 0, mouthOk = 0
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * Math.PI * 1.2 // from below-left .. below-right .. sides
    const d: V = [Math.cos(a + Math.PI), Math.sin(a + Math.PI)].map(v => -v) as V
    const side = rnd() < 0.5 ? 1 : -1
    const rn = judge([jit(pointAt(nose, d, E, rnd() < 0.5 ? 'point' : 'two', side))])
    if (only(rn, 'nose')) noseOk++
    if (rn.cheeks) noseAsCheek++
    const rm = judge([jit(pointAt(mouth, d, E, 'point', side))])
    if (only(rm, 'mouth')) mouthOk++
    const rc = judge([jit(palmOn(rnd() < 0.5 ? cheekL : cheekR, [(rnd() - 0.5) * 0.6, -1], E, side))])
    if (only(rc, 'cheeks')) cheekOk++
    if (rc.nose) cheekAsNose++
  }
  const pc = (n: number) => `${Math.round((n / N) * 100)}%`
  console.log(`  jitter: nose ${pc(noseOk)}, mouth ${pc(mouthOk)}, palm-cheek ${pc(cheekOk)} | nose->cheek mistakes ${pc(noseAsCheek)}, cheek->nose ${pc(cheekAsNose)}`)
  check('jitter: nose recognised >= 90%', noseOk / N >= 0.9)
  check('jitter: mouth recognised >= 85%', mouthOk / N >= 0.85)
  check('jitter: palm on cheek recognised >= 90%', cheekOk / N >= 0.9)
  check('jitter: nose touch counted as cheek <= 2%', noseAsCheek / N <= 0.02)
}

console.log(`\nface tests: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
