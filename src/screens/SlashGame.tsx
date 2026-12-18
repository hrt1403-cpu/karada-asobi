import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import { PRAISE_EN, PRAISE_JA, type Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { FRUITS, slashPrompt, wordLabel, type Word } from '../data/words'
import * as THREE from 'three'
import { burst, drawFloaters, drawParticles, fitCanvas, pill, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { Stage3D } from '../three/stage'
import { acquireHalves, makeFruit, releaseHalves, updateHalf, warmFruits, type FruitModel, type Half } from '../three/fruits'
import { makeKnife } from '../three/props'
import { langFor, MINI_INFO, pickOther, saveMini, shuffle, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'

const ROUNDS = 10
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const JUICE: Record<string, string[]> = {
  apple: ['#FF4D4D', '#FFF3C4'], banana: ['#FFD43B', '#FFF6D6'], grapes: ['#8B5CF6', '#D9C8FF'], strawberry: ['#FF3B5C', '#FFD1DA'],
  orange: ['#FF9A1F', '#FFE0B0'], peach: ['#FFB3A7', '#FFE5DF'], lemon: ['#FFE14D', '#FFF8C9'], watermelon: ['#FF4D6D', '#3BA55C'], cherry: ['#D7263D', '#FFB3BD'],
}

interface Fruit {
  w: Word; x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; launchAt: number
  state: 'wait' | 'fly' | 'cut' | 'gone'; cutAt: number; cutAng: number; target: boolean; touch: number
  /** 3D: the fruit model inside a wrapper (position/rotation/scale), spin speeds, and the two halves after a cut */
  model: FruitModel; obj: THREE.Group; spin: THREE.Vector3; halves: { h: Half; wrap: THREE.Group }[]
  /** recent positions, so a swipe is judged against where the fruit WAS at each moment */
  hist: { x: number; y: number; t: number }[]
}
interface Round { target: Word; lang: Lang }

export function SlashGame({ mode }: { mode: Mode }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const plan = useMemo<Round[]>(() => {
    const order = shuffle(FRUITS)
    return Array.from({ length: ROUNDS }, (_, i) => ({ target: order[i % order.length], lang: langFor(mode, i) }))
  }, [mode])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ round: 0, score: 0, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true })
  const [prompt, setPrompt] = useState<{ show: string; lang: Lang; word: Word; key: number } | null>(null)
  const S = useRef({
    i: -1, phase: 'wait' as 'wait' | 'play' | 'between' | 'done', fruits: [] as Fruit[], parts: [] as Particle[], floats: [] as Floater[],
    cursors: new HandTracker(), graceUntil: 0, stage: null as Stage3D | null, knives: new Map<string, { obj: THREE.Group; ang: number }>(), frame: null as Frame | null, handSeen: 0, relaunchAt: 0, waveAt: 0, gy: 0, swingHinted: false,
    trails: new Map<string, { x: number; y: number; t: number }[]>(),
    score: 0, combo: 0, correct: 0, misses: 0, learned: [] as { word: Word; lang: Lang }[],
  })
  // test harness (dev server only): lets the browser test read where objects are
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current
  const say = useCallback((text: string, lang: Lang) => speak(text, { lang, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: lang === 'en' ? s.enVoice : s.jaVoice }), [s])

  const cam = useCameraPose(s.facing, f => {
    const st = S.current
    st.frame = f
    st.cursors.update(f.hands, f.now)
  }, s.view !== 'camera' ? 96 : 0)

  const finish = useCallback(() => {
    const st = S.current
    st.phase = 'done'
    stopSpeech()
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'slash', st.score, st.misses)
      result = { game: 'slash', mode, score: st.score, correct: st.correct, misses: st.misses, total: ROUNDS, learned: st.learned, newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.misses === 0 ? 3 : st.misses <= 3 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  /** Throw a wave: the target plus 1–3 other fruits, in slow arcs that peak in the upper part of the screen. */
  const launch = useCallback((now: number) => {
    const st = S.current
    const c = canvasRef.current!
    const cw = c.clientWidth, ch = c.clientHeight
    const r = plan[st.i]
    const n = st.i < 4 ? 2 : st.i < 7 ? 3 : 4
    const words = shuffle([r.target, ...pickOther(FRUITS, [r.target], n - 1)])
    const speed = 1 + Math.min(st.i, 9) * 0.04
    const T = 3.4 / speed // seconds in the air
    const apex = ch * (0.5 + Math.random() * 0.12)
    const gy = (8 * apex) / (T * T)
    const rad = Math.max(36, Math.min(56, cw * 0.11))
    const lanes = shuffle(words.map((_, k) => (k + 0.5) / words.length))
    for (const f of st.fruits) if (f.state !== 'cut') f.obj.removeFromParent()
    st.fruits = st.fruits.filter(f => f.state === 'cut') // keep halves animating
    words.forEach((w, k) => {
      const x0 = cw * (0.12 + lanes[k] * 0.76)
      const model = makeFruit(w.id)
      const obj = new THREE.Group(); obj.add(model.group); obj.visible = false
      obj.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      st.stage?.layer.add(obj)
      st.fruits.push({
        w, x: x0, y: ch + rad, vx: (cw / 2 - x0) * 0.06 + (Math.random() - 0.5) * 30, vy: -(gy * T) / 2,
        r: rad, rot: 0, vr: (Math.random() - 0.5) * 2, launchAt: now + k * 420, state: 'wait', cutAt: 0, cutAng: 0, target: w.id === r.target.id, touch: 0,
        model, obj, spin: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2), halves: [], hist: [],
      })
    })
    st.waveAt = now
    st.gy = gy
  }, [plan])

  const startRound = useCallback((i: number) => {
    const st = S.current
    if (i >= ROUNDS) { finish(); return }
    st.i = i; st.phase = 'play'; st.swingHinted = false
    const r = plan[i]
    const p = slashPrompt(r.target, r.lang)
    setPrompt({ show: p.show, lang: r.lang, word: r.target, key: i })
    setUi(u => ({ ...u, round: i, mood: 'idle', bubble: '' }))
    void say(p.say, r.lang)
    launch(performance.now() + 700)
  }, [finish, launch, plan, say])

  const begin = useCallback(() => {
    if (S.current.phase !== 'wait') return
    setUi(u => ({ ...u, waiting: false }))
    startRound(0)
  }, [startRound])

  const cut = useCallback((f: Fruit, ang: number, now: number) => {
    const st = S.current
    const r = plan[st.i]
    f.state = 'cut'; f.cutAt = now; f.cutAng = ang
    // the blade's plane: contains the swipe direction and the view direction
    const nLayer = new THREE.Vector3(Math.sin(ang), Math.cos(ang), 0) // screen y is down; layer y is up
    const nLocal = nLayer.clone().applyQuaternion(f.obj.quaternion.clone().invert())
    f.obj.removeFromParent()
    f.halves = acquireHalves(f.w.id, nLocal).map((h, k) => {
      const wrap = new THREE.Group()
      wrap.position.copy(f.obj.position); wrap.quaternion.copy(f.obj.quaternion); wrap.scale.copy(f.obj.scale)
      wrap.add(h.obj)
      const sd = k === 0 ? 1 : -1
      h.vel.set(f.vx + nLayer.x * sd * 260, -f.vy * 0.3 + nLayer.y * sd * 260 + 120, 0)
      h.spin.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, sd * 3)
      st.stage?.layer.add(wrap)
      return { h, wrap }
    })
    burst(st.parts, f.x, f.y, JUICE[f.w.id] ?? ['#fff'], 26, 420)
    if (st.phase !== 'play') return // fruits cut after the round is won are just for fun
    if (f.target) {
      st.phase = 'between'
      st.combo++
      const pts = 10 + (st.combo >= 3 ? 5 : 0) + (now - st.waveAt < 3500 ? 5 : 0)
      st.score += pts; st.correct++
      if (!st.learned.some(l => l.word.id === r.target.id && l.lang === r.lang)) st.learned.push({ word: r.target, lang: r.lang })
      st.floats.push({ x: f.x, y: f.y - f.r, text: `+${pts}`, born: now, color: '#FF5E4D', size: 30 })
      st.floats.push({ x: f.x, y: f.y + f.r * 0.2, text: wordLabel(f.w, r.lang), born: now + 60, color: '#24325F', size: 32 })
      if (st.combo >= 3) st.floats.push({ x: f.x, y: f.y - f.r * 1.8, text: `${st.combo} コンボ!`, born: now + 120, color: '#8B6CFF', size: 22 })
      sfx.success()
      const praise = r.lang === 'en' ? pick(PRAISE_EN) : pick(PRAISE_JA)
      setUi(u => ({ ...u, score: st.score, mood: 'happy', bubble: `${wordLabel(r.target, r.lang)}！ ${praise}`, bounce: u.bounce + 1 }))
      const sayText = r.lang === 'en' ? `${r.target.en}! ${praise}` : `${r.target.jaSay}！ ${praise}`
      void Promise.all([say(sayText, r.lang), new Promise(res => setTimeout(res, 1500))]).then(() => { if (S.current.phase === 'between') startRound(st.i + 1) })
    } else {
      st.combo = 0; st.misses++
      sfx.retry()
      st.floats.push({ x: f.x, y: f.y, text: wordLabel(f.w, r.lang), born: now, color: '#24325F', size: 26 })
      const msg = r.lang === 'en' ? `That's ${f.w.en}!` : `それは「${f.w.ja}」だよ`
      setUi(u => ({ ...u, mood: 'encourage', bubble: msg }))
      void say(r.lang === 'en' ? `That's ${f.w.en}.` : `それは ${f.w.jaSay} だよ`, r.lang)
    }
  }, [plan, say, startRound])

  useEffect(() => {
    if (cam.phase !== 'ready') return
    let raf = 0, last = performance.now()
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const c = canvasRef.current
      if (!c) return
      const { g, cw, ch } = fitCanvas(c)
      const st = S.current
      const hands = st.cursors.list(now)
      const gy = st.gy || ch * 0.6

      if (st.phase === 'wait') {
        st.handSeen = hands.length ? st.handSeen + dt : 0
        if (st.handSeen > 0.8) begin()
      }

      // hand trails (smoothed + predicted positions) over the last ~0.25 s.
      // A SLASH = the hand is really swinging (fast, travelling) and its path crosses the fruit.
      // Assist: the called fruit has a generous "magnet" radius; a resting hand never cuts (no speed).
      const bodyS = st.frame?.body?.S ?? cw * 0.22
      const minSpeed = Math.max(330, bodyS * 2.4)
      for (const h of hands) {
        const tr = st.trails.get(h.id) ?? []
        tr.push({ x: h.x, y: h.y, t: now })
        while (tr.length && now - tr[0].t > 250) tr.shift()
        st.trails.set(h.id, tr)
      }
      for (const [id, tr] of st.trails) if (!hands.some(h => h.id === id) && tr.length && now - tr[tr.length - 1].t > 200) st.trails.delete(id)

      // physics + cutting
      let targetAlive = false
      st.fruits.sort((a, b) => Number(b.target) - Number(a.target)) // judge the called fruit first
      for (const f of st.fruits) {
        if (f.state === 'wait') { if (now >= f.launchAt) f.state = 'fly'; else continue }
        if (f.state === 'fly') {
          f.vy += gy * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt
          f.hist.push({ x: f.x, y: f.y, t: now }); while (f.hist.length && now - f.hist[0].t > 400) f.hist.shift()
          if (f.target) targetAlive = true
          if (f.y > ch + f.r * 1.2 && f.vy > 0) { f.state = 'gone'; continue }
          if (f.y > ch - 10) continue // not cuttable while still below the screen edge
          // right after the called fruit is cut, the same swing doesn't count other fruits as mistakes
          if (!f.target && now < st.graceUntil) continue
          for (const tr of st.trails.values()) {
            const ang = slashThrough(tr, f, now, minSpeed, Math.max(f.r * 0.9, bodyS * 0.45), f.target ? 1.6 : 1.05)
            if (ang !== null) { if (f.target) st.graceUntil = now + 400; cut(f, ang, now); break }
          }
          // resting a hand on a fruit does NOT cut it — after a moment, Kon shows how to slash
          if (f.state === 'fly') {
            const on = hands.some(h => Math.hypot(h.x - f.x, h.y - f.y) < f.r)
            f.touch = on ? f.touch + dt : 0
            if (f.touch > 0.6 && !st.swingHinted && st.phase === 'play') {
              st.swingHinted = true
              const lang = plan[st.i].lang
              setUi(u => ({ ...u, mood: 'think', bubble: lang === 'en' ? 'Swing your arm! Swish!' : 'うでを スパッと ふってね！' }))
              void say(lang === 'en' ? 'Swing your arm! Swish!' : '腕を スパッと 振ってね！', lang)
            }
          }
        }
      }
      // the called fruit fell without being cut: throw again (no penalty)
      if (st.phase === 'play' && !targetAlive && st.fruits.some(f => f.target) && st.fruits.filter(f => f.target).every(f => f.state === 'gone')) {
        if (!st.relaunchAt) {
          st.relaunchAt = now + 500
          const r = plan[st.i]
          setUi(u => ({ ...u, mood: 'encourage', bubble: r.lang === 'en' ? 'One more time!' : 'もう いっかい！' }))
          void say(slashPrompt(r.target, r.lang).say, r.lang)
        } else if (now > st.relaunchAt) { st.relaunchAt = 0; launch(now) }
      }

      // 3D: fruits fly and spin; halves fall apart with their cut faces showing
      const stage = st.stage
      if (stage) stage.resize(cw, ch)
      for (const f of st.fruits) {
        if (f.state === 'fly') {
          f.obj.visible = true
          f.obj.position.copy(stage ? stage.toPlay(f.x, f.y) : new THREE.Vector3())
          f.obj.scale.setScalar(f.r)
          f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.y += f.spin.y * dt; f.obj.rotation.z += f.spin.z * dt
          if (f.target && st.phase === 'play' && now - st.waveAt > 2500) { // gentle glow on the called fruit after a while
            g.strokeStyle = 'rgba(255,225,77,.9)'; g.lineWidth = 6 + Math.sin(now / 110) * 2
            g.beginPath(); g.arc(f.x, f.y, f.r * 1.2, 0, Math.PI * 2); g.stroke()
          }
          const lang = st.i >= 0 ? plan[st.i].lang : 'en'
          pill(g, wordLabel(f.w, lang), f.x, f.y + f.r + 18, Math.max(15, f.r * 0.36), '#fff', '#24325F')
        } else if (f.state === 'cut') {
          const e = (now - f.cutAt) / 1000
          for (const { h, wrap } of f.halves) {
            h.vel.y -= 1300 * dt
            wrap.position.x += h.vel.x * dt; wrap.position.y += h.vel.y * dt
            wrap.rotation.x += h.spin.x * dt; wrap.rotation.y += h.spin.y * dt; wrap.rotation.z += h.spin.z * dt
            updateHalf(h)
          }
          if (e > 1.6) { f.state = 'gone'; releaseHalves(f.w.id, f.halves.map(x => x.h)); for (const { wrap } of f.halves) wrap.removeFromParent(); f.halves = [] }
        } else if (f.state === 'gone') f.obj.removeFromParent()
      }
      // a 3D knife in each hand: it points the way the hand is moving
      if (stage) {
        const seen = new Set<string>()
        for (const h of hands) {
          seen.add(h.id)
          let k = st.knives.get(h.id)
          if (!k) { k = { obj: makeKnife(), ang: -0.6 }; stage.layer.add(k.obj); st.knives.set(h.id, k) }
          if (h.speed > 120) { // blade follows the direction of the swing
            const target = Math.atan2(-h.vy, h.vx)
            let d = target - k.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2
            k.ang += d * 0.4
          }
          k.obj.visible = true
          k.obj.position.copy(stage.toPlay(h.x, h.y)).setZ(60)
          k.obj.rotation.set(0.35, 0.25, k.ang)
          k.obj.scale.setScalar(Math.max(42, (st.frame?.body?.S ?? cw * 0.22) * 0.6))
        }
        for (const [id, k] of st.knives) if (!seen.has(id)) k.obj.visible = false
        stage.render()
      }
      // blade trail: only while the hand is really swinging (a resting hand shows nothing)
      for (const tr of st.trails.values()) {
        if (tr.length < 2) continue
        for (let k = 1; k < tr.length; k++) {
          const a = tr[k - 1], b = tr[k], age = (now - b.t) / 250
          if (Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.001, (b.t - a.t) / 1000) < minSpeed * 0.6) continue
          g.strokeStyle = `rgba(255,255,255,${0.85 * (1 - age)})`; g.lineCap = 'round'; g.lineWidth = 14 * (1 - age) + 2
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
        }
      }
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, cut, launch, plan, say])

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  // WebGL stage: the sunset bamboo world in game view, or transparent over the camera image
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'sunset' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      // build every fruit + its cut halves and compile their shaders now (no hitch on the first cut)
      stage.precompile([...warmFruits(FRUITS.map(f => f.id)), makeKnife()])
      S.current.stage = stage
    } catch { S.current.stage = null }
    const st = S.current
    let raf = 0
    const idle = () => { // draw the world while waiting for the camera
      raf = requestAnimationFrame(idle)
      if (phaseRef.current === 'ready' || !st.stage) return
      st.stage.resize(c.clientWidth, c.clientHeight); st.stage.render()
    }
    raf = requestAnimationFrame(idle)
    return () => { cancelAnimationFrame(raf); st.stage?.dispose(); st.stage = null }
  }, [s.view])
  useEffect(() => () => stopSpeech(), [])
  const exit = () => { stopSpeech(); go({ name: 'minis' }) }
  return (
    <MiniShell title={MINI_INFO.slash.title} done={ui.round + (S.current.phase === 'between' ? 1 : 0)} total={ROUNDS} score={ui.score}
      prompt={ui.waiting ? null : prompt} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => { const r = plan[S.current.i]; if (r) void say(slashPrompt(r.target, r.lang).say, r.lang) }}
      onExit={exit} onBegin={begin} />
  )
}

/**
 * Did this hand trail slash through the fruit? Returns the cut angle, or null.
 * Needs: the hand travelled far enough and fast enough recently (a real swing, not jitter or a resting
 * hand) and is still moving, and its path — measured against where the moving fruit was at each moment —
 * passed within `reach` × radius of the fruit's centre.
 */
function slashThrough(trAll: { x: number; y: number; t: number }[], f: { r: number; hist: { x: number; y: number; t: number }[] }, now: number, minSpeed: number, minTravel: number, reach: number): number | null {
  const tr = trAll.filter(p => now - p.t <= 220)
  if (tr.length < 2 || !f.hist.length) return null
  const a = tr[0], b = tr[tr.length - 1]
  if (now - b.t > 60) return null
  const at = (t: number) => {
    const h = f.hist
    if (t <= h[0].t) return h[0]
    for (let k = 1; k < h.length; k++) if (h[k].t >= t) { const p0 = h[k - 1], q = h[k], u = (t - p0.t) / Math.max(1e-6, q.t - p0.t); return { x: p0.x + (q.x - p0.x) * u, y: p0.y + (q.y - p0.y) * u } }
    return h[h.length - 1]
  }
  // everything is measured RELATIVE to the fruit: a hand that just follows / rests on a fruit isn't a swing
  const rel = tr.map(q => { const c = at(q.t); return { x: q.x - c.x, y: q.y - c.y } })
  const r0 = rel[0], r1 = rel[rel.length - 1], rp = rel[rel.length - 2]
  const travel = Math.hypot(r1.x - r0.x, r1.y - r0.y)
  const span = Math.max(0.016, (b.t - a.t) / 1000)
  if (travel < minTravel || travel / span < minSpeed) return null
  const pt = tr[tr.length - 2]
  if (Math.hypot(r1.x - rp.x, r1.y - rp.y) / Math.max(0.008, (b.t - pt.t) / 1000) < minSpeed * 0.4) return null // swing has stopped
  let close = Infinity
  for (let k = 1; k < rel.length; k++) close = Math.min(close, segDist(0, 0, rel[k - 1].x, rel[k - 1].y, rel[k].x, rel[k].y))
  return close < f.r * reach ? Math.atan2(b.y - a.y, b.x - a.x) : null
}

/** distance from point (px,py) to segment a-b */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}
