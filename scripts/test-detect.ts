// Unit tests for the pose judges using synthetic skeletons (portrait 480x640 camera frame).
// Run: npm test
import { analyze, instant, Tracker, type LM } from '../src/lib/detect'
import { ALL_ACTIONS, type ActionId } from '../src/data/actions'

const W = 480, H = 640
type Pt = [number, number]
type Pose = Record<string, Pt>

// unmirrored camera image: the person's LEFT side appears on the image RIGHT (larger x)
function base(scale = 1, ox = 0, oy = 0): Pose {
  const P: Pose = {
    nose: [240, 120], eyeIL: [248, 108], eyeL: [255, 108], eyeOL: [262, 108], eyeIR: [232, 108], eyeR: [225, 108], eyeOR: [218, 108],
    earL: [280, 115], earR: [200, 115], mouthL: [252, 140], mouthR: [228, 140],
    shL: [300, 200], shR: [180, 200], elL: [315, 270], elR: [165, 270], wrL: [320, 340], wrR: [160, 340],
    hipL: [275, 360], hipR: [205, 360], knL: [278, 470], knR: [202, 470], anL: [280, 580], anR: [200, 580],
  }
  for (const k in P) P[k] = [(P[k][0] - 240) * scale + 240 + ox, (P[k][1] - 320) * scale + 320 + oy]
  return P
}

function hand(P: Pose, side: 'L' | 'R', wr: Pt, toward: Pt, s = 1) {
  const dx = toward[0] - wr[0], dy = toward[1] - wr[1]
  const n = Math.hypot(dx, dy) || 1
  const ux = dx / n, uy = dy / n
  P['wr' + side] = wr
  P['in' + side] = [wr[0] + ux * 25 * s, wr[1] + uy * 25 * s]
  P['th' + side] = [wr[0] + ux * 15 * s - uy * 10 * s, wr[1] + uy * 15 * s + ux * 10 * s]
  P['pi' + side] = [wr[0] + ux * 18 * s + uy * 10 * s, wr[1] + uy * 18 * s - ux * 10 * s]
}

// place the hand so its extrapolated fingertip lands exactly on `target`, arriving from `from`
function handTo(P: Pose, side: 'L' | 'R', target: Pt, from: Pt, s = 1) {
  const dx = target[0] - from[0], dy = target[1] - from[1], n = Math.hypot(dx, dy)
  const wr: Pt = [target[0] - dx / n * 42.5 * s, target[1] - dy / n * 42.5 * s]
  hand(P, side, wr, target, s)
}

export function toLM(P: Pose): LM[] {
  if (!P.inL) hand(P, 'L', P.wrL, [P.wrL[0], P.wrL[1] + 10])
  if (!P.inR) hand(P, 'R', P.wrR, [P.wrR[0], P.wrR[1] + 10])
  const order = ['nose', 'eyeIL', 'eyeL', 'eyeOL', 'eyeIR', 'eyeR', 'eyeOR', 'earL', 'earR', 'mouthL', 'mouthR', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'piL', 'piR', 'inL', 'inR', 'thL', 'thR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR', 'anL', 'anR', 'anL', 'anR']
  return order.map(k => ({ x: P[k][0] / W, y: P[k][1] / H, z: 0, visibility: 0.95 }))
}

export const poses: Record<string, (s?: number, ox?: number, oy?: number) => Pose> = {
  stand: (s, ox, oy) => base(s, ox, oy),
  head: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); const t = P.nose; const top: Pt = [t[0], t[1] - 75 * s]; handTo(P, 'R', [top[0] - 8 * s, top[1]], [top[0] - 60, top[1] + 30], s); handTo(P, 'L', [top[0] + 8 * s, top[1]], [top[0] + 60, top[1] + 30], s); return P },
  nose: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); const t = P.nose; handTo(P, 'R', t, [t[0] - 10, t[1] + 80], s); return P },
  mouth: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); const m: Pt = [(P.mouthL[0] + P.mouthR[0]) / 2, P.mouthL[1]]; handTo(P, 'R', m, [m[0] - 10, m[1] + 80], s); return P },
  ears: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); handTo(P, 'L', P.earL, [P.earL[0] + 10, P.earL[1] + 80], s); handTo(P, 'R', P.earR, [P.earR[0] - 10, P.earR[1] + 80], s); return P },
  cheeks: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); hand(P, 'L', [P.mouthL[0] + 20 * s, P.mouthL[1] + 55 * s], [P.mouthL[0] + 14 * s, P.mouthL[1] - 10 * s], s); hand(P, 'R', [P.mouthR[0] - 20 * s, P.mouthR[1] + 55 * s], [P.mouthR[0] - 14 * s, P.mouthR[1] - 10 * s], s); return P },
  shoulders: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); hand(P, 'L', [P.shR[0] + 30 * s, P.shR[1] + 30 * s], P.shR, s); hand(P, 'R', [P.shL[0] - 30 * s, P.shL[1] + 30 * s], P.shL, s); return P },
  tummy: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); hand(P, 'L', [265 * s + 240 * (1 - s) + ox, 300 * s + 320 * (1 - s) + oy], [240 * s + 240 * (1 - s) + ox, 310 * s + 320 * (1 - s) + oy], s); hand(P, 'R', [215 * s + 240 * (1 - s) + ox, 300 * s + 320 * (1 - s) + oy], [240 * s + 240 * (1 - s) + ox, 310 * s + 320 * (1 - s) + oy], s); return P },
  knees: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); hand(P, 'L', [P.knL[0], P.knL[1] - 40 * s], P.knL, s); hand(P, 'R', [P.knR[0], P.knR[1] - 40 * s], P.knR, s); return P },
  rightHand: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); P.elR = [P.shR[0] - 10 * s, P.shR[1] - 80 * s]; hand(P, 'R', [P.shR[0] - 15 * s, P.shR[1] - 195 * s], [P.shR[0] - 15 * s, 0], s); return P },
  leftHand: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); P.elL = [P.shL[0] + 10 * s, P.shL[1] - 80 * s]; hand(P, 'L', [P.shL[0] + 15 * s, P.shL[1] - 195 * s], [P.shL[0] + 15 * s, 0], s); return P },
  bothHands: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); hand(P, 'R', [P.shR[0] - 15 * s, P.shR[1] - 195 * s], [P.shR[0] - 15 * s, 0], s); hand(P, 'L', [P.shL[0] + 15 * s, P.shL[1] - 195 * s], [P.shL[0] + 15 * s, 0], s); return P },
  armsOut: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); P.elL = [P.shL[0] + 70 * s, P.shL[1]]; P.elR = [P.shR[0] - 70 * s, P.shR[1]]; hand(P, 'L', [P.shL[0] + 140 * s, P.shL[1] + 5 * s], [P.shL[0] + 300 * s, P.shL[1]], s); hand(P, 'R', [P.shR[0] - 140 * s, P.shR[1] + 5 * s], [P.shR[0] - 300 * s, P.shR[1]], s); return P },
  squat: (s = 1, ox = 0, oy = 0) => {
    const P = base(s, ox, oy); const d = 95 * s
    for (const k of Object.keys(P)) if (!/^(an|kn)/.test(k)) P[k] = [P[k][0], P[k][1] + d]
    P.knL = [P.knL[0] + 30 * s, P.knL[1] + 5 * s]; P.knR = [P.knR[0] - 30 * s, P.knR[1] + 5 * s]; return P
  },
  oneLeg: (s = 1, ox = 0, oy = 0) => { const P = base(s, ox, oy); P.knR = [P.knR[0] - 10 * s, P.knR[1] - 60 * s]; P.anR = [P.anR[0], P.anR[1] - 80 * s]; return P },
}

if (process.argv.includes('--dump')) {
  const out: Record<string, LM[]> = {}
  for (const [k, f] of Object.entries(poses)) out[k] = toLM(f(0.8))
  const apartP = poses.armsOut(0.8); const tog = base(0.8); hand(tog, 'L', [250, 260], [250, 230]); hand(tog, 'R', [230, 260], [230, 230])
  out.clapApart = toLM(apartP); out.clapTogether = toLM(tog)
  console.log(JSON.stringify(out)); process.exit(0)
}

// run the suite only when executed directly (test-face.ts imports the pose builders)
if (process.argv[1]?.includes('test-detect')) {
let fail = 0, pass = 0
function check(name: string, cond: boolean, info = '') {
  if (cond) pass++
  else { fail++; console.log('  FAIL', name, info) }
}

const ctx = { scale: 1, standThigh: 0.92 }
const variants: [number, number, number, string][] = [[1, 0, 0, 'normal'], [0.6, 0, -60, 'small/far child'], [1.25, 10, 20, 'close'], [0.75, 90, 0, 'off-centre']]

for (const [s, ox, oy, label] of variants) {
  for (const [pname, fn] of Object.entries(poses)) {
    const b = analyze(toLM(fn(s, ox, oy)), W, H)!
    for (const a of ALL_ACTIONS) {
      if (a === 'clap') continue
      const got = instant(b, a, ctx)
      const want = pname === a
      // known natural overlaps are acceptable (e.g. raising both hands also passes over the head)
      const overlap: Record<string, string[]> = { squat: ['knees'], knees: ['squat'], oneLeg: ['knees'], ears: ['cheeks'] }
      if (!want && got && overlap[pname]?.includes(a)) continue
      check(`[${label}] pose=${pname} action=${a}`, !!got === want, `got ${got}`)
    }
  }
}

// mirror-safety: a person raising their RIGHT hand appears on the image LEFT in raw frames
{
  const P = poses.rightHand()
  check('right hand is on image-left in raw frame', P.wrR[0] < 240)
}

// tracker: hold time + jitter tolerance + clap events
function run(target: ActionId, frames: Pose[], fps = 30, distractors: ActionId[] = []) {
  const tr = new Tracker(target, target === 'clap' ? 0 : 0.45, distractors)
  let t = 1000, res, wrong: ActionId | null = null
  for (const f of frames) { res = tr.update(analyze(toLM(f), W, H), t); wrong = wrong ?? res.wrong; t += 1000 / fps; if (res.done) return { done: true, at: t, res, wrong } }
  return { done: false, at: t, res, wrong }
}
const rep = (p: Pose, n: number) => Array.from({ length: n }, () => p)
check('hold: 0.2s of head is not enough', !run('head', rep(poses.head(), 6)).done)
check('hold: 0.6s of head succeeds', run('head', rep(poses.head(), 18)).done)
check('jitter: single dropped frame does not reset', run('head', [...rep(poses.head(), 8), poses.stand(), ...rep(poses.head(), 8)]).done)
check('standing never succeeds', !run('nose', rep(poses.stand(), 90)).done)
const apart = poses.armsOut()
const together = (() => { const P = base(); hand(P, 'L', [250, 260], [250, 230]); hand(P, 'R', [230, 260], [230, 230]); return P })()
check('clap x2 succeeds', run('clap', [...rep(apart, 5), ...rep(together, 3), ...rep(apart, 5), ...rep(together, 3)]).done)
check('hands resting together (no clap) fails', !run('clap', rep(together, 60)).done)
check('single clap is not enough', !run('clap', [...rep(apart, 5), ...rep(together, 30)]).done)
const w = run('rightHand', rep(poses.leftHand(), 60), 30, ['rightHand', 'leftHand', 'bothHands'])
check('raising LEFT for "right hand" -> gentle wrong=leftHand', !w.done && w.wrong === 'leftHand', JSON.stringify(w.res))
const sq = new Tracker('squat', 0.45, [])
let t = 0, done = false
for (let i = 0; i < 30; i++) sq.update(analyze(toLM(poses.stand()), W, H), (t += 33))
for (let i = 0; i < 30; i++) done = sq.update(analyze(toLM(poses.squat()), W, H), (t += 33)).done || done
check('squat after standing calibration', done)

// noise robustness: every pose held for 1.5s with landmark jitter must succeed; standing with jitter never must
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5)
const noisy = (P: Pose, amt: number): Pose => Object.fromEntries(Object.entries(toLM2(P)).map(([k, v]) => [k, [v[0] + rnd() * amt, v[1] + rnd() * amt]])) as Pose
function toLM2(P: Pose) { toLM(P); return P }
for (const a of ALL_ACTIONS) {
  if (a === 'clap') continue
  const fr = Array.from({ length: 45 }, () => noisy(poses[a](0.8), 10))
  check(`noisy ${a} succeeds`, run(a, fr).done)
  const st = Array.from({ length: 90 }, () => noisy(poses.stand(0.8), 10))
  check(`noisy standing never passes ${a}`, !run(a, st).done)
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
}
