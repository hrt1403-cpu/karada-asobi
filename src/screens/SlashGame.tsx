import { Impact } from '../lib/impact'
// ことば スラッシュ — 60-second score attack. Fruit flies in from the bottom, the sides and the sky; every
// fruit cut scores. Small fruit is worth more, the gold apple 50, and the rainbow star 100 + FEVER
// (fruit rain, double points). Cutting several fruits in one swing gives a bonus. Each cut fruit shows and
// says its name (English / Japanese / mix), so words are picked up while playing.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import type { Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { FRUITS, SPECIAL_FRUITS, wordLabel, type Word } from '../data/words'
import { burst, drawFloaters, drawParticles, fitCanvas, pill, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { MINI_INFO, saveMini, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { acquireHalves, makeFruit, releaseHalves, updateHalf, warmFruits, type FruitModel, type Half } from '../three/fruits'
import { makeKnife } from '../three/props'
import { Stage3D } from '../three/stage'

const DURATION = 60
const FEVER_MS = 5000
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const POINTS: Record<string, number> = { cherry: 15, grapes: 15, strawberry: 12, golden: 50, starfruit: 100 }
const SIZE: Record<string, number> = { watermelon: 1.3, cherry: 0.85, grapes: 0.95, strawberry: 0.95, golden: 1.05, starfruit: 1.1 }
const JUICE: Record<string, string[]> = {
  apple: ['#FF4D4D', '#FFF3C4'], banana: ['#FFD43B', '#FFF6D6'], grapes: ['#8B5CF6', '#D9C8FF'], strawberry: ['#FF3B5C', '#FFD1DA'],
  orange: ['#FF9A1F', '#FFE0B0'], peach: ['#FFB3A7', '#FFE5DF'], lemon: ['#FFE14D', '#FFF8C9'], watermelon: ['#FF4D6D', '#3BA55C'], cherry: ['#D7263D', '#FFB3BD'],
  golden: ['#FFD23C', '#FFF3B0', '#ffffff'], starfruit: ['#ff4d6d', '#ff9f1c', '#ffe14d', '#3ddc84', '#3d8bff', '#9b5cff'],
}
const CHEER_EN = ['Nice!', 'Great!', 'Super!', 'Wow!']
const CHEER_JA = ['いいね！', 'すごい！', 'じょうず！', 'やったね！']

interface Fruit {
  w: Word; lang: Lang; x: number; y: number; vx: number; vy: number; g: number; r: number
  state: 'fly' | 'cut' | 'gone'; cutAt: number; touch: number; inside: boolean
  model: FruitModel; obj: THREE.Group; spin: THREE.Vector3; halves: { h: Half; wrap: THREE.Group }[]
  /** recent positions, so a swing is judged against where the fruit WAS at each moment */
  hist: { x: number; y: number; t: number }[]
}

export function SlashGame({ mode }: { mode: Mode }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ score: 0, left: DURATION, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true, fever: false, banner: '' as string, count: 0 })
  const S = useRef({
    phase: 'wait' as 'wait' | 'count' | 'play' | 'end' | 'done', countAt: 0, startAt: 0, nextSpawn: 0, feverUntil: 0,
    fruits: [] as Fruit[], parts: [] as Particle[], floats: [] as Floater[],
    cursors: new HandTracker(), stage: null as Stage3D | null, knives: new Map<string, { obj: THREE.Group; ang: number }>(), frame: null as Frame | null,
    handSeen: 0, swingHinted: false, trails: new Map<string, { x: number; y: number; t: number }[]>(),
    score: 0, cut: 0, spawned: 0, fell: 0, learned: [] as { word: Word; lang: Lang }[], lastSay: 0, lastSec: DURATION,
    swing: new Map<string, { t: number; n: number }>(),
  })
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current // browser-test harness only
  const say = useCallback((text: string, lang: Lang) => speak(text, { lang, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: lang === 'en' ? s.enVoice : s.jaVoice }), [s])
  const langOf = (): Lang => (mode === 'mix' ? (Math.random() < 0.5 ? 'en' : 'ja') : mode)

  const impact = useRef(new Impact('juice'))
  const cam = useCameraPose(s.facing, f => {
    S.current.frame = f
    S.current.cursors.update(f.hands, f.now)
  }, s.view !== 'camera' ? 96 : 0)

  const finish = useCallback(() => {
    const st = S.current
    if (st.phase === 'done') return
    st.phase = 'done'
    stopSpeech()
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'slash', st.score, st.fell)
      result = { game: 'slash', mode, score: st.score, correct: st.cut, misses: st.fell, total: st.spawned, learned: st.learned, newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.score >= 750 ? 3 : st.score >= 400 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  /** throw one fruit in from the bottom, a side, or the sky */
  const spawnOne = useCallback((now: number, cw: number, ch: number, level: number, fever: boolean) => {
    const st = S.current
    const specialOnScreen = st.fruits.some(f => f.state === 'fly' && POINTS[f.w.id] >= 50)
    let w = pick(FRUITS)
    if (!fever && !specialOnScreen) {
      const x = Math.random()
      if (x < 0.03 && level > 0.15) w = SPECIAL_FRUITS[1]
      else if (x < 0.09) w = SPECIAL_FRUITS[0]
    }
    if (import.meta.env.DEV) { // browser-test harness: force the next fruit
      const wnd = window as unknown as { __forceNext?: string }
      if (wnd.__forceNext) { w = [...FRUITS, ...SPECIAL_FRUITS].find(x => x.id === wnd.__forceNext) ?? w; wnd.__forceNext = undefined }
    }
    const base = Math.max(34, Math.min(52, cw * 0.105))
    const r = base * (SIZE[w.id] ?? 1) * rnd(0.92, 1.08)
    const speed = (1 + level * 0.35) * (w.id === 'golden' ? 1.25 : 1)
    const kind = fever ? (Math.random() < 0.65 ? 'top' : 'bottom') : (() => { const x = Math.random(); return x < 0.55 ? 'bottom' : x < 0.85 ? 'side' : 'top' })()
    let x: number, y: number, vx: number, vy: number, g: number
    if (kind === 'bottom') { // upward arc
      x = rnd(0.12, 0.88) * cw; y = ch + r
      const H = rnd(0.45, 0.8) * ch, T = rnd(2.6, 3.4) / speed
      g = (8 * H) / (T * T); vy = -(g * T) / 2; vx = (rnd(0.1, 0.9) * cw - x) / T
    } else if (kind === 'side') { // across from the left or right
      const left = Math.random() < 0.5
      x = left ? -r : cw + r; y = rnd(0.45, 0.8) * ch
      vx = (left ? 1 : -1) * rnd(0.42, 0.62) * cw * speed; vy = -rnd(0.35, 0.6) * ch * speed; g = ch * 0.55 * speed * speed
    } else { // floating down from the sky
      x = rnd(0.15, 0.85) * cw; y = -r
      vx = rnd(-30, 30); vy = rnd(60, 130) * speed; g = ch * 0.12
    }
    const model = makeFruit(w.id)
    const obj = new THREE.Group(); obj.add(model.group); obj.visible = false
    obj.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))
    st.stage?.layer.add(obj)
    st.fruits.push({
      w, lang: langOf(), x, y, vx, vy, g, r, state: 'fly', cutAt: 0, touch: 0, inside: false,
      model, obj, spin: new THREE.Vector3(rnd(-1.5, 1.5), rnd(-1.5, 1.5), rnd(-1, 1)), halves: [], hist: [],
    })
    st.spawned++
  }, [mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const cut = useCallback((f: Fruit, ang: number, now: number, hand: string) => {
    const st = S.current
    f.state = 'cut'; f.cutAt = now
    const nLayer = new THREE.Vector3(Math.sin(ang), Math.cos(ang), 0)
    const nLocal = nLayer.clone().applyQuaternion(f.obj.quaternion.clone().invert())
    f.obj.removeFromParent()
    f.halves = acquireHalves(f.w.id, nLocal).map((h, k) => {
      const wrap = new THREE.Group()
      wrap.position.copy(f.obj.position); wrap.quaternion.copy(f.obj.quaternion); wrap.scale.copy(f.obj.scale)
      wrap.add(h.obj)
      const sd = k === 0 ? 1 : -1
      h.vel.set(f.vx * 0.5 + nLayer.x * sd * 260, -f.vy * 0.3 + nLayer.y * sd * 260 + 120, 0)
      h.spin.set(rnd(-2, 2), rnd(-2, 2), sd * 3)
      st.stage?.layer.add(wrap)
      return { h, wrap }
    })
    const special = (POINTS[f.w.id] ?? 10) >= 50
    burst(st.parts, f.x, f.y, JUICE[f.w.id] ?? ['#fff'], special ? 46 : 24, special ? 560 : 420)
    if (st.phase !== 'play') return
    const fever = now < st.feverUntil
    const pts = (POINTS[f.w.id] ?? 10) * (fever ? 2 : 1)
    // several fruits in one swing → bonus
    const sw = st.swing.get(hand)
    const n = sw && now - sw.t < 350 ? sw.n + 1 : 1
    st.swing.set(hand, { t: now, n })
    const bonus = n >= 2 ? 10 * (n - 1) : 0
    impact.current.hit(f.x,f.y); st.score += pts + bonus; st.cut++
    st.floats.push({ x: f.x, y: f.y - f.r, text: `+${pts}`, born: now, color: special ? '#FFB300' : '#FF5E4D', size: special ? 40 : 30 })
    st.floats.push({ x: f.x, y: f.y + f.r * 0.3, text: wordLabel(f.w, f.lang), born: now + 40, color: '#24325F', size: 26 })
    if (bonus) st.floats.push({ x: f.x, y: f.y - f.r * 2.8, text: `${n}こ ぎり！ +${bonus}`, born: now + 80, color: '#8B6CFF', size: 26 })
    if (!st.learned.some(l => l.word.id === f.w.id && l.lang === f.lang)) st.learned.push({ word: f.w, lang: f.lang })
    if (special) sfx.bigslice(); else sfx.slice()
    setTimeout(() => sfx.coin(), 90)
    // say the fruit's name (not on every cut — it would overlap)
    if (special || now - st.lastSay > 1300) { st.lastSay = now; void say(f.lang === 'en' ? f.w.en : f.w.jaSay, f.lang) }
    if (f.w.id === 'starfruit') {
      st.feverUntil = now + FEVER_MS
      sfx.fanfare()
      setUi(u => ({ ...u, score: st.score, fever: true, banner: 'フィーバー！ ×2', mood: 'wow', bubble: f.lang === 'en' ? 'FEVER TIME!' : 'フィーバー タイム！', bounce: u.bounce + 1 }))
      setTimeout(() => setUi(u => ({ ...u, banner: '' })), 1400)
      return
    }
    const cheer = bonus || special
    setUi(u => ({ ...u, score: st.score, ...(cheer ? { mood: 'happy' as Mood, bubble: special ? (f.lang === 'en' ? 'Gold! +50!' : 'きんいろ！ +50！') : (f.lang === 'en' ? `${n} at once! ${pick(CHEER_EN)}` : `${n}こ いっぺんに！ ${pick(CHEER_JA)}`), bounce: u.bounce + 1 } : {}) }))
  }, [say])

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    st.phase = 'count'; st.countAt = performance.now()
    setUi(u => ({ ...u, waiting: false, count: 3, bubble: mode === 'en' ? 'Slash all the fruit!' : 'くだものを きりまくれ！' }))
    sfx.tick()
  }, [mode])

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

      // --- flow: wait for a hand → 3-2-1 → 60 s of play → "そこまで！" → results
      if (st.phase === 'wait') { st.handSeen = hands.length ? st.handSeen + dt : 0; if (st.handSeen > 0.8) begin() }
      if (st.phase === 'count') {
        const k = 3 - Math.floor((now - st.countAt) / 800)
        if (k <= 0) { st.phase = 'play'; st.startAt = now; st.nextSpawn = now + 200; sfx.success(); setUi(u => ({ ...u, count: 0, banner: 'スタート！' })); setTimeout(() => setUi(u => ({ ...u, banner: '' })), 900) }
        else setUi(u => { if (u.count !== k) { sfx.tick(); return { ...u, count: k } } return u })
      }
      const fever = now < st.feverUntil
      if (st.phase === 'play') {
        const elapsed = (now - st.startAt) / 1000, left = DURATION - elapsed
        const sec = Math.ceil(left)
        if (sec !== st.lastSec) { st.lastSec = sec; if (sec <= 5 && sec > 0) sfx.tick(); setUi(u => ({ ...u, left, fever })) }
        if (!fever && ui.fever) setUi(u => ({ ...u, fever: false }))
        if (left <= 0) {
          st.phase = 'end'
          setUi(u => ({ ...u, left: 0, fever: false, banner: 'そこまで！', mood: 'cheer', bubble: mode === 'en' ? 'Time up! Great job!' : 'おしまい！ よく がんばったね！' }))
          sfx.fanfare()
          setTimeout(finish, 2000)
        } else if (now >= st.nextSpawn) {
          const level = Math.min(1, elapsed / DURATION)
          const n = fever ? 1 + Math.floor(Math.random() * 2) : level < 0.3 ? 1 : level < 0.65 ? 1 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 3)
          for (let k = 0; k < n; k++) spawnOne(now, cw, ch, level, fever)
          st.nextSpawn = now + (fever ? 330 : (1.5 - level * 0.75) * 1000 * rnd(0.8, 1.2))
        }
      }

      // --- hand trails (smoothed + predicted positions)
      const bodyS = st.frame?.body?.S ?? cw * 0.22
      const minSpeed = Math.max(330, bodyS * 2.4)
      for (const h of hands) {
        const tr = st.trails.get(h.id) ?? []
        tr.push({ x: h.x, y: h.y, t: now })
        while (tr.length && now - tr[0].t > 250) tr.shift()
        st.trails.set(h.id, tr)
      }
      for (const [id, tr] of st.trails) if (!hands.some(h => h.id === id) && tr.length && now - tr[tr.length - 1].t > 200) st.trails.delete(id)

      // --- physics + cutting (any fruit can be cut; generous reach so swings feel good)
      for (const f of st.fruits) {
        if (f.state !== 'fly') continue
        f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt
        f.hist.push({ x: f.x, y: f.y, t: now }); while (f.hist.length && now - f.hist[0].t > 400) f.hist.shift()
        const onScreen = f.x > -f.r * 0.3 && f.x < cw + f.r * 0.3 && f.y > -f.r * 0.3 && f.y < ch + f.r * 0.3
        if (onScreen) f.inside = true
        if (f.inside && !onScreen && ((f.y > ch && f.vy > 0) || (f.x < 0 && f.vx < 0) || (f.x > cw && f.vx > 0))) { f.state = 'gone'; f.obj.removeFromParent(); st.fell++; continue }
        if (!onScreen || st.phase === 'wait' || st.phase === 'count') continue
        for (const [hid, tr] of st.trails) {
          const ang = slashThrough(tr, f, now, minSpeed, Math.max(f.r * 0.9, bodyS * 0.45), 1.25)
          if (ang !== null) { cut(f, ang, now, hid); break }
        }
        if (f.state === 'fly') { // a resting hand doesn't cut — Kon shows how, once
          const on = hands.some(h => Math.hypot(h.x - f.x, h.y - f.y) < f.r)
          f.touch = on ? f.touch + dt : 0
          if (f.touch > 0.6 && !st.swingHinted && st.phase === 'play') {
            st.swingHinted = true
            setUi(u => ({ ...u, mood: 'think', bubble: mode === 'en' ? 'Swing your arm! Swish!' : 'うでを スパッと ふってね！' }))
            void say(mode === 'en' ? 'Swing your arm! Swish!' : '腕を スパッと 振ってね！', mode === 'en' ? 'en' : 'ja')
          }
        }
      }

      // --- 3D
      const stage = st.stage
      if (stage) stage.resize(cw, ch)
      if (fever) { // rainbow glow around the screen during FEVER
        const a = 0.25 + 0.15 * Math.sin(now / 120)
        const gr = g.createLinearGradient(0, 0, cw, ch)
        gr.addColorStop(0, `rgba(255,77,109,${a})`); gr.addColorStop(0.5, `rgba(255,225,77,${a})`); gr.addColorStop(1, `rgba(61,139,255,${a})`)
        g.strokeStyle = gr; g.lineWidth = 18; g.strokeRect(0, 0, cw, ch)
      }
      for (const f of st.fruits) {
        if (f.state === 'fly') {
          f.obj.visible = true
          if (stage) f.obj.position.copy(stage.toPlay(f.x, f.y))
          f.obj.scale.setScalar(f.r)
          f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.y += f.spin.y * dt; f.obj.rotation.z += f.spin.z * dt
          const pts = POINTS[f.w.id] ?? 10
          if (pts >= 50) { // sparkle ring on special fruit
            g.strokeStyle = f.w.id === 'golden' ? 'rgba(255,214,60,.9)' : `hsla(${(now / 4) % 360},90%,60%,.9)`
            g.lineWidth = 5 + Math.sin(now / 90) * 2
            g.beginPath(); g.arc(f.x, f.y, f.r * 1.3, 0, Math.PI * 2); g.stroke()
          }
          pill(g, wordLabel(f.w, f.lang), f.x, f.y + f.r + 16, Math.max(14, f.r * 0.33), pts >= 50 ? '#FFC93C' : '#fff', '#24325F')
        } else if (f.state === 'cut') {
          const e = (now - f.cutAt) / 1000
          for (const { h, wrap } of f.halves) {
            h.vel.y -= 1300 * dt
            wrap.position.x += h.vel.x * dt; wrap.position.y += h.vel.y * dt
            wrap.rotation.x += h.spin.x * dt; wrap.rotation.y += h.spin.y * dt; wrap.rotation.z += h.spin.z * dt
            updateHalf(h)
          }
          if (e > 1.5) { f.state = 'gone'; releaseHalves(f.w.id, f.halves.map(x => x.h)); for (const { wrap } of f.halves) wrap.removeFromParent(); f.halves = [] }
        }
      }
      st.fruits = st.fruits.filter(f => f.state !== 'gone')
      if (stage) {
        const seen = new Set<string>()
        for (const h of hands) {
          seen.add(h.id)
          let k = st.knives.get(h.id)
          if (!k) { k = { obj: makeKnife(), ang: -0.6 }; stage.layer.add(k.obj); st.knives.set(h.id, k) }
          if (h.speed > 120) {
            const target = Math.atan2(-h.vy, h.vx)
            let d = target - k.ang; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2
            k.ang += d * 0.4
          }
          k.obj.visible = true
          k.obj.position.copy(stage.toPlay(h.x, h.y)).setZ(60)
          k.obj.rotation.set(0.35, 0.25, k.ang)
          k.obj.scale.setScalar(Math.max(42, bodyS * 0.6))
        }
        for (const [id, k] of st.knives) if (!seen.has(id)) k.obj.visible = false
        stage.render()
      }
      // blade trail while swinging
      for (const tr of st.trails.values()) {
        for (let k = 1; k < tr.length; k++) {
          const a = tr[k - 1], b = tr[k], age = (now - b.t) / 250
          if (Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.001, (b.t - a.t) / 1000) < minSpeed * 0.6) continue
          g.strokeStyle = fever ? `hsla(${(now / 3 + k * 30) % 360},95%,65%,${0.9 * (1 - age)})` : `rgba(255,255,255,${0.85 * (1 - age)})`
          g.lineCap = 'round'; g.lineWidth = 14 * (1 - age) + 2
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke()
        }
      }
      impact.current.draw(g,now)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, cut, finish, spawnOne, say, mode, ui.fever])

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  // WebGL stage: the sunset bamboo world (or transparent over the camera image); models + shaders prepared up front
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'sunset' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      stage.precompile([...warmFruits([...FRUITS, ...SPECIAL_FRUITS].map(f => f.id)), makeKnife()])
      S.current.stage = stage
    } catch { S.current.stage = null }
    const st = S.current
    let raf = 0
    const idle = () => {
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
    <MiniShell title={MINI_INFO.slash.title} done={0} total={0} score={ui.score} timer={{ left: ui.left, total: DURATION, fever: ui.fever }} hideListen
      prompt={null} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => {}} onExit={exit} onBegin={begin}>
      {ui.count > 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div key={ui.count} className="text-[120px] font-black text-white" style={{ textShadow: '0 6px 0 rgba(36,50,95,.5)' }}>{ui.count}</div>
        </div>
      )}
      {ui.banner && (
        <div className="pointer-events-none absolute inset-x-0 top-[28%] grid place-items-center">
          <div className="rounded-[26px] px-6 py-3 text-[clamp(32px,10vw,54px)] font-black text-white shadow-pop"
            style={{ background: ui.banner.startsWith('フィーバー') ? 'linear-gradient(90deg,#ff4d6d,#ff9f1c,#3ddc84,#3d8bff,#9b5cff)' : '#FF5E4D' }}>{ui.banner}</div>
        </div>
      )}
      {ui.fever && !ui.banner && (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-4 py-1 text-lg font-black text-white"
          style={{ background: 'linear-gradient(90deg,#ff4d6d,#ffe14d,#3ddc84,#3d8bff)' }}>FEVER ×2</div>
      )}
      {!ui.waiting && ui.left <= 5 && ui.left > 0 && (
        <div className="pointer-events-none absolute right-4 top-3 text-[56px] font-black text-white" style={{ textShadow: '0 4px 0 rgba(255,94,77,.8)' }}>{Math.ceil(ui.left)}</div>
      )}
    </MiniShell>
  )
}

/**
 * Did this hand trail slash through the fruit? Returns the cut angle, or null.
 * Measured RELATIVE to the moving fruit: the hand must really swing past it (fast enough, far enough,
 * still moving); a hand resting on or following a fruit never cuts. `reach` × radius is the forgiveness.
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
  const rel = tr.map(q => { const c = at(q.t); return { x: q.x - c.x, y: q.y - c.y } })
  const r0 = rel[0], r1 = rel[rel.length - 1], rp = rel[rel.length - 2]
  const travel = Math.hypot(r1.x - r0.x, r1.y - r0.y)
  const span = Math.max(0.016, (b.t - a.t) / 1000)
  if (travel < minTravel || travel / span < minSpeed) return null
  const pt = tr[tr.length - 2]
  if (Math.hypot(r1.x - rp.x, r1.y - rp.y) / Math.max(0.008, (b.t - pt.t) / 1000) < minSpeed * 0.4) return null
  let close = Infinity
  for (let k = 1; k < rel.length; k++) close = Math.min(close, segDist(0, 0, rel[k - 1].x, rel[k - 1].y, rel[k].x, rel[k].y))
  return close < f.r * reach ? Math.atan2(b.y - a.y, b.x - a.x) : null
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}
