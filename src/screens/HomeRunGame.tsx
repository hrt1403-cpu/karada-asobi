// ホームラン — batter's-eye view of a 3D ballpark. A bear pitcher winds up and throws 10 pitches
// (normal / fast / curve / gold). Swing your hand through the target ring as the ball arrives: timing and
// swing speed decide the distance. 100 m or more = HOME RUN with fireworks. A missed pitch costs nothing.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import type { Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { burst, drawFloaters, drawParticles, fitCanvas, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { MINI_INFO, saveMini, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { makeBaseball, makeBat, makePitcher } from '../three/props'
import { Stage3D } from '../three/stage'

type Pitch = 'normal' | 'fast' | 'curve' | 'gold'
const PITCHES = 10
const M = 60 // world units per metre (matches the ballpark scenery)
const MOUND_Z = -18.4 * M
const WINDUP = 1.15
const FLIGHT: Record<Pitch, number> = { normal: 1.35, fast: 0.95, curve: 1.3, gold: 1.2 }
const EARLY = 0.26, LATE = 0.18 // hit window around the arrival (s)
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/** distance from point p to segment ab */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy
  const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L) : 0
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

/** Pitch order: slow, friendly start; a curve, fast balls and golden balls later. */
function plan(): Pitch[] {
  const p: Pitch[] = ['normal', 'normal', 'normal', 'curve', 'fast', 'normal', 'curve', 'fast', 'normal', 'gold']
  const g = 4 + Math.floor(Math.random() * 4); p[g] = 'gold' // one more gold ball somewhere in the middle
  return p
}

/** Distance in metres from timing quality q (0..1) and swing power p (0..1). Exported for tests. */
export function hitDistance(q: number, p: number, kind: Pitch, jitter = 0) {
  return Math.round(35 + 105 * Math.pow(clamp(q), 0.7) * (0.6 + 0.4 * clamp(p)) + (kind === 'fast' ? 8 : 0) + jitter)
}

interface Flight { start: THREE.Vector3; side: number; dist: number; height: number; t0: number; dur: number; hr: boolean; trail: { x: number; y: number }[]; landed: boolean }

export function HomeRunGame({ mode }: { mode: Mode }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ score: 0, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true, banner: '', bannerColor: '#E23B3B', count: 0, pitch: 0, dist: -1, hrs: 0, kind: 'normal' as Pitch })
  const S = useRef({
    phase: 'wait' as 'wait' | 'count' | 'play' | 'end' | 'done', countAt: 0, handSeen: 0,
    cursors: new HandTracker(), frame: null as Frame | null, stage: null as Stage3D | null,
    pitches: plan(), idx: -1, step: 'idle' as 'idle' | 'windup' | 'flight' | 'hit' | 'strike', stepAt: 0, tArr: 0, nextAt: 0,
    pitcher: null as THREE.Group | null, ball: null as THREE.Mesh | null, balls: {} as Record<Pitch, THREE.Mesh>, bat: null as THREE.Group | null,
    layerInv: new THREE.Matrix4(), p0: new THREE.Vector3(), p1: new THREE.Vector3(), curve: 0, ax: 0, ay: 0, r: 20,
    flight: null as Flight | null, lastSwing: -1e9, lastSwingDt: 0, batAng: 0.6, batTips: [] as { gx: number; gy: number; tx: number; ty: number; t: number }[],
    prevHands: new Map<string, { x: number; y: number }>(),
    parts: [] as Particle[], floats: [] as Floater[], flash: 0, shake: 0, fireworksUntil: 0, nextFw: 0,
    score: 0, hits: 0, hrs: 0, best: 0, learned: [] as { word: never; lang: Lang }[],
  })
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current // browser-test harness only
  const say = useCallback((text: string, l: Lang) => speak(text, { lang: l, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: l === 'en' ? s.enVoice : s.jaVoice }), [s])
  const langOf = (): Lang => (mode === 'mix' ? (Math.random() < 0.5 ? 'en' : 'ja') : mode)

  const cam = useCameraPose(s.facing, f => { S.current.frame = f; S.current.cursors.update(f.hands, f.now) }, s.view !== 'camera' ? 96 : 0)

  const finish = useCallback(() => {
    const st = S.current
    if (st.phase === 'done') return
    st.phase = 'done'
    stopSpeech()
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'homerun', st.score, 0)
      result = { game: 'homerun', mode, score: st.score, correct: st.hits, misses: 0, total: PITCHES, learned: [], newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.hrs >= 3 ? 3 : st.hrs >= 1 || st.hits >= 5 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    st.phase = 'count'; st.countAt = performance.now()
    setUi(u => ({ ...u, waiting: false, count: 3, bubble: mode === 'ja' ? 'ボールが きたら バットを ふろう！' : 'Swing when the ball comes!' }))
    sfx.tick()
  }, [mode])

  const nextPitch = useCallback((now: number) => {
    const st = S.current
    st.idx++
    if (st.idx >= PITCHES) {
      st.phase = 'end'; st.step = 'idle'
      const l = langOf()
      setUi(u => ({ ...u, banner: 'ゲームセット！', bannerColor: '#24325F', mood: 'cheer', bubble: st.hrs ? (l === 'en' ? `${st.hrs} home runs! Great!` : `ホームラン ${st.hrs}ほん！ すごい！`) : (l === 'en' ? 'Nice batting!' : 'ナイス バッティング！') }))
      sfx.fanfare()
      setTimeout(finish, 2200)
      return
    }
    const kind = st.pitches[st.idx]
    st.step = 'windup'; st.stepAt = now
    const ball = st.balls[kind]
    if (st.ball && st.ball !== ball) st.ball.visible = false
    st.ball = ball
    st.flight = null
    if (st.pitcher) (st.pitcher.userData.ball as THREE.Object3D).visible = true
    const name = kind === 'fast' ? 'はやい ボール！' : kind === 'curve' ? 'まがる ボール！' : kind === 'gold' ? 'きんの ボール！ ×2' : ''
    setUi(u => ({ ...u, pitch: st.idx + 1, dist: -1, kind, banner: name, bannerColor: kind === 'gold' ? '#D99A00' : kind === 'fast' ? '#FF5E4D' : '#3D8BFF', mood: 'idle', bubble: st.idx === PITCHES - 1 ? 'ラスト ボール！' : u.bubble }))
    if (name) setTimeout(() => setUi(u => (u.banner === name ? { ...u, banner: '' } : u)), 1100)
  }, [finish]) // eslint-disable-line react-hooks/exhaustive-deps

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
      const stage = st.stage
      if (stage) stage.resize(cw, ch)
      const hands = st.cursors.list(now)
      const bodyS = st.frame?.body?.S ?? cw * 0.22
      const minSpeed = Math.max(320, bodyS * 2.2)
      st.ax = cw * 0.5; st.ay = ch * 0.66; st.r = Math.max(16, Math.min(cw, ch) * 0.045)
      const reach = Math.max(cw * 0.2, bodyS * 1.15)

      if (st.phase === 'wait') { st.handSeen = hands.length ? st.handSeen + dt : 0; if (st.handSeen > 0.8) begin() }
      if (st.phase === 'count') {
        const k = 3 - Math.floor((now - st.countAt) / 800)
        if (k <= 0) { st.phase = 'play'; sfx.success(); setUi(u => ({ ...u, count: 0, banner: 'プレイボール！', bannerColor: '#E23B3B' })); setTimeout(() => setUi(u => ({ ...u, banner: '' })), 1000); st.nextAt = now + 900 }
        else setUi(u => { if (u.count !== k) { sfx.tick(); return { ...u, count: k } } return u })
      }
      if (st.phase === 'play' && st.step === 'idle' && now >= st.nextAt) nextPitch(now)

      // ---- pitcher animation and ball flight ----
      const P = st.pitcher, kind = st.pitches[Math.max(0, st.idx)]
      if (P && stage) {
        const arm = P.userData.arm as THREE.Object3D, knee = P.userData.knee as THREE.Object3D
        let a = 0.15, kn = 0
        if (st.step === 'windup') {
          const u = (now - st.stepAt) / 1000 / WINDUP
          if (u < 0.55) { const e = u / 0.55; kn = Math.sin(e * Math.PI / 2) * 1.2; a = -e * 2.6 }
          else { const e = (u - 0.55) / 0.45; kn = 1.2 * (1 - e); a = -2.6 + e * 3.9 }
          if (u >= 1) {
            // release
            st.step = 'flight'; st.stepAt = now; st.tArr = now + FLIGHT[kind] * 1000 * (st.idx < 3 ? 1.12 : 1)
            ;(P.userData.ball as THREE.Object3D).visible = false
            const hand = new THREE.Vector3(); (P.userData.ball as THREE.Object3D).getWorldPosition(hand)
            st.layerInv.copy(stage.layer.matrixWorld).invert()
            st.p0.copy(hand.applyMatrix4(st.layerInv))
            st.curve = kind === 'curve' ? (Math.random() < 0.5 ? -1 : 1) : 0
            const ax = st.ax + st.curve * cw * 0.06 + (kind === 'normal' ? rnd(-0.04, 0.04) * cw : 0)
            st.p1.copy(stage.toPlayAt(ax, st.ay, 0))
            if (st.ball) { st.ball.visible = true; st.ball.scale.setScalar(st.r) }
            sfx.tap()
          }
        } else if (st.step === 'flight') a = 1.3
        arm.rotation.x = a; knee.rotation.x = -kn
        P.rotation.y = st.step === 'windup' ? Math.sin(clamp((now - st.stepAt) / 1000 / WINDUP) * Math.PI) * 0.5 : 0
      }

      const ball = st.ball
      let ballScreen: { x: number; y: number; k: number } | null = null
      if (st.step === 'flight' && ball && stage) {
        const dur = (st.tArr - st.stepAt) / 1000
        const u = (now - st.stepAt) / 1000 / dur
        const pos = st.p0.clone().lerp(st.p1, u)
        pos.y += Math.sin(Math.PI * clamp(u)) * st.r * 1.6 // slight arc
        if (st.curve) pos.x += -st.curve * cw * 0.22 * Math.sin(Math.PI * clamp(u)) * (1 - u * 0.3) // bends in from the side
        ball.position.copy(pos)
        ball.rotation.x += dt * (kind === 'fast' ? 40 : 22)
        ballScreen = stage.toScreen(pos)
        const dtA = (st.tArr - now) / 1000

        // swing check: a fast hand passing through the hitting zone while the ball arrives
        let swung: { speed: number; vx: number } | null = null
        for (const h of hands) {
          const prev = st.prevHands.get(h.id) ?? { x: h.x, y: h.y }
          if (h.speed >= minSpeed && segDist(st.ax, st.ay, prev.x, prev.y, h.x, h.y) < reach) {
            if (!swung || h.speed > swung.speed) swung = { speed: h.speed, vx: h.vx }
          }
        }
        if (swung && now - st.lastSwing > 250) { st.lastSwing = now; st.lastSwingDt = dtA }
        if (swung && dtA <= EARLY && dtA >= -LATE) {
          // HIT!
          const q = 1 - Math.abs(dtA - 0.03) / 0.22
          const p = (swung.speed - minSpeed) / (minSpeed * 2.5)
          const dist = hitDistance(q, p, kind, rnd(-4, 4))
          const hr = dist >= 100
          st.step = 'hit'; st.stepAt = now
          st.flight = { start: pos.clone(), side: clamp((dtA - 0.03) * 4, -0.8, 0.8) * (s.facing === 'user' ? 1 : -1) + rnd(-0.1, 0.1), dist, height: dist < 45 ? 2 : dist * 0.33, t0: now, dur: 1.3 + dist / 100 * 1.4, hr, trail: [], landed: false }
          st.hits++
          sfx.drive(); st.flash = now; st.shake = now
          sfx.crack()
          burst(st.parts, ballScreen.x, ballScreen.y, ['#ffffff', '#FFE14D', '#FF9F1C'], 26, 620)
          st.floats.push({ x: ballScreen.x, y: ballScreen.y - 40, text: 'カキーン！', born: now, color: '#E23B3B', size: 44 })
          setUi(u => ({ ...u, dist: 0, mood: 'wow', bounce: u.bounce + 1 }))
        } else if (dtA < -LATE) {
          // strike — no penalty, just encouragement
          st.step = 'strike'; st.stepAt = now
          const early = now - st.lastSwing < 1500 && st.lastSwingDt > EARLY
          const l = langOf()
          sfx.pop()
          const msg = early ? (l === 'en' ? 'Too early! Wait for it!' : 'ちょっと はやい！ ひきつけて！') : (l === 'en' ? 'Strike! Swing harder!' : 'ストライク！ おもいきり ふろう！')
          setUi(u => ({ ...u, banner: 'ストライク', bannerColor: '#6B7280', mood: 'idle', bubble: msg }))
          void say(l === 'en' ? 'Strike!' : 'ストライク！', l)
          setTimeout(() => setUi(u => (u.banner === 'ストライク' ? { ...u, banner: '' } : u)), 900)
        }
      }
      if (st.step === 'strike' && ball) {
        // ball flies past the batter into the catcher's mitt
        const e = (now - st.stepAt) / 1000
        ball.position.z += dt * 1600; ball.position.y -= dt * 200
        if (e > 0.25) ball.visible = false
        if (e > 0.9) { st.step = 'idle'; st.nextAt = now + 300 }
      }
      if (st.step === 'hit' && ball && stage && st.flight) {
        const f = st.flight
        const sN = clamp((now - f.t0) / 1000 / f.dur)
        const e = 1 - Math.pow(1 - sN, 1.6)
        const W = new THREE.Vector3(f.side * f.dist * M * 0.5 * e, 140 + f.height * M * 4 * e * (1 - e), -f.dist * M * e)
        const v = stage.fromWorld(W.x, W.y, W.z)
        const v0 = stage.fromWorld(0, 140, 0)
        v.add(f.start.clone().sub(v0).multiplyScalar(Math.pow(1 - sN, 3)))
        ball.position.copy(v)
        ball.rotation.x += dt * 30
        ballScreen = stage.toScreen(v)
        f.trail.push({ x: ballScreen.x, y: ballScreen.y }); if (f.trail.length > 26) f.trail.shift()
        const shown = Math.round(f.dist * e)
        if (shown !== ui.dist) setUi(u => (u.dist === shown ? u : { ...u, dist: shown }))
        if (sN >= 1 && !f.landed) {
          f.landed = true
          const gold = kind === 'gold'
          const pts = (f.dist + (f.hr ? 50 : 0)) * (gold ? 2 : 1)
          st.score += pts
          st.best = Math.max(st.best, f.dist)
          const l = langOf()
          if (f.hr) {
            st.hrs++
            st.fireworksUntil = now + 2200
            sfx.fanfare(); sfx.cheer(); sfx.boom()
            setUi(u => ({ ...u, score: st.score, hrs: st.hrs, banner: 'ホームラン！', bannerColor: '#E23B3B', mood: 'cheer', bounce: u.bounce + 1, bubble: l === 'en' ? `Home run! ${f.dist} meters!` : `ホームラン！ ${f.dist}メートル！` }))
            void say(l === 'en' ? `Home run! ${f.dist} meters!` : `ホームラン！ ${f.dist}メートル！`, l)
          } else {
            const label = f.dist >= 70 ? 'ナイスヒット！' : f.dist >= 45 ? 'ヒット！' : 'ゴロ！'
            sfx.success()
            setUi(u => ({ ...u, score: st.score, banner: label, bannerColor: '#3D8BFF', mood: 'happy', bounce: u.bounce + 1, bubble: l === 'en' ? `${f.dist} meters! Nice!` : `${f.dist}メートル！ いいね！` }))
            void say(l === 'en' ? `${f.dist} meters!` : `${f.dist}メートル！`, l)
          }
          st.floats.push({ x: cw / 2, y: ch * 0.3, text: `+${pts}${gold ? ' ×2' : ''}`, born: now, color: gold ? '#D99A00' : '#24325F', size: 40 })
          setTimeout(() => setUi(u => ({ ...u, banner: '' })), f.hr ? 1900 : 1200)
          st.nextAt = now + (f.hr ? 2300 : 1300)
        }
        if (f.landed && now >= st.nextAt - 200) { ball.visible = false; st.step = 'idle' }
      }

      // ---- bat follows the hand ----
      const bat = st.bat
      let grip: { x: number; y: number; vx: number; vy: number; speed: number } | null = null
      if (hands.length === 1) grip = hands[0]
      else if (hands.length >= 2) {
        const [h1, h2] = hands
        grip = Math.hypot(h1.x - h2.x, h1.y - h2.y) < cw * 0.25
          ? { x: (h1.x + h2.x) / 2, y: (h1.y + h2.y) / 2, vx: (h1.vx + h2.vx) / 2, vy: (h1.vy + h2.vy) / 2, speed: Math.max(h1.speed, h2.speed) }
          : (h1.speed > h2.speed ? h1 : h2)
      }
      if (bat && stage) {
        bat.visible = !!grip && st.phase !== 'wait'
        if (grip) {
          const swinging = grip.speed > minSpeed * 0.7
          const target = swinging ? Math.atan2(grip.vx, grip.vy) : (grip.x > cw / 2 ? 0.7 : -0.7)
          let d = target - st.batAng; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2
          st.batAng += d * Math.min(1, dt * (swinging ? 22 : 6))
          bat.position.copy(stage.toPlay(grip.x, grip.y)); bat.position.z = 40
          bat.rotation.set(0.35, 0, st.batAng)
          const L = Math.max(150, cw * 0.3)
          bat.scale.setScalar(L)
          const tx = grip.x - Math.sin(st.batAng) * L, ty = grip.y - Math.cos(st.batAng) * L
          if (swinging) st.batTips.push({ gx: grip.x, gy: grip.y, tx, ty, t: now })
        }
      }
      st.prevHands = new Map(hands.map(h => [h.id, { x: h.x, y: h.y }]))
      if (stage) stage.render()

      // ---- 2D overlay ----
      // target ring with an approach circle (timing cue)
      if (st.step === 'flight' || st.step === 'windup') {
        const u = st.step === 'flight' ? clamp(1 - (st.tArr - now) / 1000 / FLIGHT[kind]) : 0
        g.save()
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; g.setLineDash([10, 8])
        g.beginPath(); g.arc(st.ax, st.ay, reach * 0.55, 0, Math.PI * 2); g.stroke(); g.setLineDash([])
        if (st.step === 'flight' && u > 0.25) {
          const rr = reach * 0.55 * (1 + 2.2 * (1 - u))
          g.strokeStyle = kind === 'gold' ? '#FFD23C' : kind === 'fast' ? '#FF5E4D' : '#FFE14D'
          g.globalAlpha = clamp((u - 0.25) * 3); g.lineWidth = 7
          g.beginPath(); g.arc(st.ax, st.ay, rr, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1
        }
        g.restore()
      }
      // ball glow / fire trail so it reads at any distance
      if (ballScreen && ball?.visible) {
        const rr = st.r * ballScreen.k
        if (kind === 'fast' || kind === 'gold' || st.step === 'hit') {
          const gr = g.createRadialGradient(ballScreen.x, ballScreen.y, rr * 0.5, ballScreen.x, ballScreen.y, rr * 2.6)
          gr.addColorStop(0, kind === 'gold' ? 'rgba(255,210,60,.7)' : kind === 'fast' ? 'rgba(255,94,40,.6)' : 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
          g.fillStyle = gr; g.beginPath(); g.arc(ballScreen.x, ballScreen.y, rr * 2.6, 0, Math.PI * 2); g.fill()
        }
      }
      if (st.flight && st.step === 'hit') {
        const t = st.flight.trail
        for (let i = 1; i < t.length; i++) {
          g.strokeStyle = `rgba(255,255,255,${(i / t.length) * 0.8})`; g.lineWidth = 2 + (i / t.length) * 6; g.lineCap = 'round'
          g.beginPath(); g.moveTo(t[i - 1].x, t[i - 1].y); g.lineTo(t[i].x, t[i].y); g.stroke()
        }
      }
      // swing blur
      st.batTips = st.batTips.filter(b => now - b.t < 140)
      for (let i = 1; i < st.batTips.length; i++) {
        const a0 = st.batTips[i - 1], a1 = st.batTips[i]
        g.fillStyle = `rgba(255,255,255,${0.35 * (1 - (now - a1.t) / 140)})`
        g.beginPath(); g.moveTo(a0.gx, a0.gy); g.lineTo(a0.tx, a0.ty); g.lineTo(a1.tx, a1.ty); g.lineTo(a1.gx, a1.gy); g.closePath(); g.fill()
      }
      // contact flash
      if (now - st.flash < 160) { g.fillStyle = `rgba(255,255,255,${0.5 * (1 - (now - st.flash) / 160)})`; g.fillRect(0, 0, cw, ch) }
      // fireworks
      if (now < st.fireworksUntil && now >= st.nextFw) {
        st.nextFw = now + rnd(180, 320)
        const cols = [['#FF4D6D', '#FFD23C'], ['#3D8BFF', '#9FD8FF'], ['#22C55E', '#FFFFFF'], ['#9B5CFF', '#FF8FB8']][Math.floor(Math.random() * 4)]
        burst(st.parts, rnd(0.15, 0.85) * cw, rnd(0.1, 0.4) * ch, cols, 34, 520)
        sfx.boom()
      }
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
      // camera shake on contact
      const sh = now - st.shake < 220 ? (1 - (now - st.shake) / 220) * 10 : 0
      const follow = st.step==='hit' && ballScreen ? Math.sin(Math.PI*clamp((now-st.stepAt)/1800))*.16 : 0
      const tr = follow && ballScreen ? 'translate('+((cw/2-ballScreen.x)*follow)+'px,'+((ch/2-ballScreen.y)*follow)+'px) scale('+(1+follow)+')' : sh ? `translate(${rnd(-sh, sh)}px,${rnd(-sh, sh)}px)` : ''
      if (c.style.transform !== tr) c.style.transform = tr
      if (glRef.current && glRef.current.style.transform !== tr) glRef.current.style.transform = tr
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, nextPitch, say, ui.dist]) // eslint-disable-line react-hooks/exhaustive-deps

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    const st = S.current
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'ballpark' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      const balls = { normal: makeBaseball('normal'), fast: makeBaseball('fast'), curve: makeBaseball('curve'), gold: makeBaseball('gold') }
      const bat = makeBat(), pitcher = makePitcher()
      stage.precompile([...Object.values(balls), bat, pitcher])
      for (const b of Object.values(balls)) { b.visible = false; stage.layer.add(b) }
      bat.visible = false; stage.layer.add(bat)
      // the pitcher stands on the mound of the baked ballpark, at true scale
      pitcher.position.copy(stage.fromWorld(0, 22, MOUND_Z)); pitcher.scale.setScalar(60); pitcher.visible = true
      // layer space is camera space: tilt him with the camera pitch so he stands upright
      pitcher.rotation.order = 'YXZ'
      stage.layer.add(pitcher)
      pitcher.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -stage.camera.rotation.x))
      st.balls = balls; st.bat = bat; st.pitcher = pitcher
      st.stage = stage
    } catch { st.stage = null }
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
    <MiniShell title={MINI_INFO.homerun.title} done={Math.max(0, ui.pitch - 1)} total={PITCHES} score={ui.score} hideListen
      prompt={null} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => {}} onExit={exit} onBegin={begin}>
      {ui.count > 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-[120px] font-black text-white" style={{ textShadow: '0 6px 0 rgba(36,50,95,.5)' }}>{ui.count}</div>
        </div>
      )}
      {!ui.waiting && ui.pitch > 0 && (
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          <div className="rounded-2xl bg-[#10183a]/85 px-3 py-1.5 font-black text-white">ボール <span className="text-[#FFD23C]">{ui.pitch}</span> / {PITCHES}</div>
          {ui.hrs > 0 && <div className="rounded-2xl bg-[#E23B3B]/90 px-3 py-1 text-sm font-black text-white">ホームラン {ui.hrs}</div>}
        </div>
      )}
      {ui.dist >= 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-[14%] grid place-items-center">
          <div className="rounded-[22px] bg-[#10183a]/85 px-5 py-1 text-[clamp(40px,12vw,72px)] font-black tabular-nums" style={{ color: ui.dist >= 100 ? '#FFD23C' : '#fff' }}>{ui.dist}<span className="text-[0.5em]">m</span></div>
        </div>
      )}
      {ui.banner && (
        <div className="pointer-events-none absolute inset-x-0 top-[34%] grid place-items-center">
          <div className="rounded-[26px] px-6 py-3 text-[clamp(30px,9vw,54px)] font-black text-white shadow-pop" style={{ background: ui.banner === 'ホームラン！' ? 'linear-gradient(90deg,#E23B3B,#FF9F1C,#FFD23C)' : ui.bannerColor }}>{ui.banner}</div>
        </div>
      )}
    </MiniShell>
  )
}
