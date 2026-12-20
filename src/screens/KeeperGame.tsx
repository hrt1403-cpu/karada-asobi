import { Impact } from '../lib/impact'
// シュート キーパー — 60-second score attack as the goalkeeper. Three bear strikers keep shooting; stop the
// balls with your gloves (your hands). Fire shots are fast (20), the gold ball 50, the rainbow ball 100 +
// FEVER (rapid shots, double points). Consecutive saves give a bonus. Conceding is never punished.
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
import { makeBall, makeGlove, makeGoalFrame, makeKicker } from '../three/props'
import { Stage3D } from '../three/stage'

const DURATION = 60
const FEVER_MS = 5000
const Z0 = -2400 // penalty spot depth (play units)
const KICK_X = [0.24, 0.5, 0.76]
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
type Kind = 'normal' | 'fire' | 'gold' | 'star'
const POINTS: Record<Kind, number> = { normal: 10, fire: 20, gold: 50, star: 100 }
const SAVE_EN = ['Nice save!', 'Great save!', 'Super keeper!']
const SAVE_JA = ['ナイスセーブ！', 'とめた！', 'すごい キーパー！']

interface Ball {
  kind: Kind; mesh: THREE.Mesh; kicker: number; kickAt: number; flightT: number
  spot: THREE.Vector3; end: THREE.Vector3; target: { x: number; y: number }; arc: number; curve: number
  state: 'runup' | 'fly' | 'saved' | 'goal'; t: number; doneAt: number; vel: THREE.Vector3
}

export function KeeperGame({ mode }: { mode: Mode }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const lang: Lang = mode === 'ja' ? 'ja' : 'en'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ score: 0, left: DURATION, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true, fever: false, banner: '', count: 0 })
  const S = useRef({
    phase: 'wait' as 'wait' | 'count' | 'play' | 'end' | 'done', countAt: 0, startAt: 0, nextShot: 0, feverUntil: 0, lastSec: DURATION, handSeen: 0,
    cursors: new HandTracker(), frame: null as Frame | null, stage: null as Stage3D | null,
    kickers: [] as THREE.Group[], kickerBusy: [0, 0, 0], goal: null as THREE.Group | null, goalSize: '',
    gloves: new Map<string, { obj: THREE.Group; pop: number }>(), balls: [] as Ball[], r: 40,
    score: 0, saves: 0, goals: 0, shots: 0, streak: 0, lastSay: 0, parts: [] as Particle[], floats: [] as Floater[],
  })
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current // browser-test harness only
  const say = useCallback((text: string, l: Lang) => speak(text, { lang: l, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: l === 'en' ? s.enVoice : s.jaVoice }), [s])
  const sayLang = (): Lang => (mode === 'mix' ? (Math.random() < 0.5 ? 'en' : 'ja') : lang)

  const impact = useRef(new Impact('shield'))
  const cam = useCameraPose(s.facing, f => { S.current.frame = f; S.current.cursors.update(f.hands, f.now) }, s.view !== 'camera' ? 96 : 0)

  const finish = useCallback(() => {
    const st = S.current
    if (st.phase === 'done') return
    st.phase = 'done'
    stopSpeech()
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'keeper', st.score, st.goals)
      result = { game: 'keeper', mode, score: st.score, correct: st.saves, misses: st.goals, total: st.shots, learned: [], newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.score >= 600 ? 3 : st.score >= 300 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  /** a landing spot within the child's reach, inside the goal */
  const targetSpot = useCallback((cw: number, ch: number, r: number) => {
    const b = S.current.frame?.body ?? { cx: cw / 2, cy: ch * 0.55, S: cw * 0.24, noseY: ch * 0.4 }
    const a = rnd(-Math.PI * 1.05, Math.PI * 0.05) // mostly around and above the shoulders
    const rad = b.S * rnd(0.5, 1.6)
    const x = b.cx + Math.cos(a) * rad, y = b.cy + 0.2 * b.S + Math.sin(a) * rad * 1.1
    return { x: Math.min(cw - r - 16, Math.max(r + 16, x)), y: Math.min(ch - r - 16, Math.max(110 + r, y)) }
  }, [])

  /** one shot: a free bear runs up, then kicks a ball to a spot within reach */
  const shoot = useCallback((now: number, cw: number, ch: number, level: number, fever: boolean) => {
    const st = S.current
    if (!st.stage) return
    const free = [0, 1, 2].filter(k => now > st.kickerBusy[k])
    if (!free.length) return
    const k = pick(free)
    const specialUp = st.balls.some(b => (b.kind === 'gold' || b.kind === 'star') && (b.state === 'runup' || b.state === 'fly'))
    let kind: Kind = 'normal'
    const x = Math.random()
    if (import.meta.env.DEV && (window as unknown as { __forceNext?: Kind }).__forceNext) { kind = (window as unknown as { __forceNext: Kind }).__forceNext; (window as unknown as { __forceNext?: Kind }).__forceNext = undefined }
    else if (!fever && !specialUp && level > 0.15 && x < 0.03) kind = 'star'
    else if (!fever && !specialUp && x < 0.09) kind = 'gold'
    else if (level > 0.2 && x < 0.35) kind = 'fire'
    const r = st.r
    const target = targetSpot(cw, ch, r)
    const sx = KICK_X[k] * cw
    const spot = st.stage.toPlayAt(sx, ch * 0.46, Z0)
    const mesh = makeBall(kind === 'star' ? 'gold' : kind)
    mesh.userData.star = kind === 'star'
    mesh.visible = false; mesh.scale.setScalar(r); mesh.position.copy(spot)
    st.stage.layer.add(mesh)
    const flightT = (1.9 - level * 0.65) * (kind === 'fire' ? 0.7 : 1) * (fever ? 0.85 : 1)
    st.balls.push({ kind, mesh, kicker: k, kickAt: now + 550, flightT, spot, end: st.stage.toPlay(target.x, target.y), target, arc: rnd(50, 170), curve: level > 0.3 && kind !== 'fire' ? rnd(-130, 130) : 0, state: 'runup', t: 0, doneAt: 0, vel: new THREE.Vector3() })
    st.kickerBusy[k] = now + 900
    st.shots++
  }, [targetSpot])

  const onSave = useCallback((b: Ball, now: number, sx: number, sy: number) => {
    const st = S.current
    b.state = 'saved'; b.doneAt = now
    b.vel.set(rnd(-600, 600), 900, -1800)
    const fever = now < st.feverUntil
    st.saves++; st.streak++
    const bonus = st.streak >= 3 ? 5 * Math.min(4, st.streak - 2) : 0
    const pts = POINTS[b.kind] * (fever ? 2 : 1) + bonus
    impact.current.hit(sx,sy); st.score += pts
    const special = b.kind === 'gold' || b.kind === 'star'
    burst(st.parts, sx, sy, b.kind === 'star' ? ['#ff4d6d', '#ff9f1c', '#ffe14d', '#3ddc84', '#3d8bff', '#9b5cff'] : b.kind === 'gold' ? ['#FFD23C', '#fff'] : ['#22c55e', '#FFC93C', '#fff', '#3D8BFF'], special ? 46 : 28, special ? 560 : 460)
    st.floats.push({ x: sx, y: sy - st.r * 1.3, text: `+${pts}`, born: now, color: special ? '#FFB300' : '#FF5E4D', size: special ? 40 : 32 })
    if (st.streak >= 3) st.floats.push({ x: sx, y: sy - st.r * 2.3, text: `${st.streak}れんぞく！`, born: now + 80, color: '#8B6CFF', size: 24 })
    for (const gl of st.gloves.values()) gl.pop = now
    if (special) sfx.bigslice(); else sfx.success()
    setTimeout(() => sfx.coin(), 150)
    const l = sayLang()
    if (special || now - st.lastSay > 1800) { st.lastSay = now; void say(b.kind === 'gold' ? (l === 'en' ? 'Gold! Fifty points!' : '金の ボール！ 50点！') : pick(l === 'en' ? SAVE_EN : SAVE_JA), l) }
    if (b.kind === 'star') {
      st.feverUntil = now + FEVER_MS
      sfx.fanfare()
      setUi(u => ({ ...u, score: st.score, fever: true, banner: 'フィーバー！ ×2', mood: 'wow', bubble: l === 'en' ? 'FEVER TIME!' : 'フィーバー タイム！', bounce: u.bounce + 1 }))
      setTimeout(() => setUi(u => ({ ...u, banner: '' })), 1400)
      return
    }
    setUi(u => ({ ...u, score: st.score, ...(special || st.streak % 5 === 0 ? { mood: 'happy' as Mood, bubble: special ? (l === 'en' ? 'Gold! +50!' : 'きんいろ！ +50！') : (l === 'en' ? `${st.streak} saves in a row!` : `${st.streak}かい れんぞく！`), bounce: u.bounce + 1 } : {}) }))
  }, [say]) // eslint-disable-line react-hooks/exhaustive-deps

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    st.phase = 'count'; st.countAt = performance.now()
    setUi(u => ({ ...u, waiting: false, count: 3, bubble: lang === 'en' ? 'Stop all the shots!' : 'シュートを ぜんぶ とめよう！' }))
    sfx.tick()
  }, [lang])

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
      const stage = st.stage
      st.r = Math.max(30, Math.min(56, (st.frame?.body?.S ?? cw * 0.24) * 0.42))
      if (stage) {
        stage.resize(cw, ch)
        const size = `${cw}x${ch}`
        if (st.goalSize !== size) {
          st.goal?.removeFromParent(); st.goal = makeGoalFrame(cw, ch); stage.layer.add(st.goal); st.goalSize = size
          // the bears stand on the edge of the box, each on its own spot
          st.kickers.forEach((kk, i) => {
            const spot = stage.toPlayAt(KICK_X[i] * cw, ch * 0.46, Z0)
            const k = stage.toScreen(spot).k
            kk.scale.setScalar((ch * 0.125) / (2.4 * k))
            kk.position.copy(stage.toPlayAt(KICK_X[i] * cw - 70, ch * 0.46 + st.r * k, Z0 - 250))
            kk.userData.home = kk.position.clone()
            kk.rotation.set(0, (1 - i) * 0.3, 0)
          })
        }
      }

      // --- flow: wait for a hand → 3-2-1 → 60 s → "そこまで！" → results
      if (st.phase === 'wait') { st.handSeen = hands.length ? st.handSeen + dt : 0; if (st.handSeen > 0.8) begin() }
      if (st.phase === 'count') {
        const k = 3 - Math.floor((now - st.countAt) / 800)
        if (k <= 0) { st.phase = 'play'; st.startAt = now; st.nextShot = now + 300; sfx.success(); setUi(u => ({ ...u, count: 0, banner: 'スタート！' })); setTimeout(() => setUi(u => ({ ...u, banner: '' })), 900) }
        else setUi(u => { if (u.count !== k) { sfx.tick(); return { ...u, count: k } } return u })
      }
      const fever = now < st.feverUntil
      if (st.phase === 'play') {
        const elapsed = (now - st.startAt) / 1000, left = DURATION - elapsed
        const sec = Math.ceil(left)
        if (sec !== st.lastSec) { st.lastSec = sec; if (sec <= 5 && sec > 0) sfx.tick(); setUi(u => ({ ...u, left, fever })) }
        if (left <= 0) {
          st.phase = 'end'
          setUi(u => ({ ...u, left: 0, fever: false, banner: 'そこまで！', mood: 'cheer', bubble: lang === 'en' ? 'Time up! Great keeping!' : 'おしまい！ よく とめたね！' }))
          sfx.fanfare()
          setTimeout(finish, 2200)
        } else if (now >= st.nextShot) {
          const level = Math.min(1, elapsed / DURATION)
          shoot(now, cw, ch, level, fever)
          if (level > 0.45 && !fever && Math.random() < 0.35) shoot(now, cw, ch, level, fever) // two at once
          st.nextShot = now + (fever ? 420 : (2.1 - level * 1.1) * 1000 * rnd(0.85, 1.15))
        }
      }

      // --- balls: run-up, flight, catch (checked along the path, so fast balls are never skipped)
      for (const b of st.balls) {
        const kk = st.kickers[b.kicker]
        if (b.state === 'runup') {
          const p = 1 - Math.max(0, (b.kickAt - now) / 550)
          b.mesh.visible = true; b.mesh.position.copy(b.spot)
          if (kk && kk.userData.home) {
            const home = kk.userData.home as THREE.Vector3
            kk.position.set(home.x + (b.spot.x - 50 - home.x) * p, home.y + Math.abs(Math.sin(p * Math.PI * 3)) * 25, home.z + (b.spot.z - 40 - home.z) * p)
            ;(kk.userData.leg as THREE.Group).rotation.x = p > 0.7 ? -1.3 * ((p - 0.7) / 0.3) : 0.4 * Math.sin(p * Math.PI * 3)
          }
          if (now >= b.kickAt) { b.state = 'fly'; b.t = 0; sfx.clap() }
          continue
        }
        if (kk && kk.userData.home && now - b.kickAt < 700 && now - b.kickAt > 250) { // walk back
          kk.position.lerp(kk.userData.home as THREE.Vector3, 0.2); (kk.userData.leg as THREE.Group).rotation.x *= 0.85
        }
        const pos = (t: number) => {
          const p = new THREE.Vector3().lerpVectors(b.spot, b.end, t)
          p.y += Math.sin(Math.PI * t) * b.arc; p.x += Math.sin(Math.PI * t) * b.curve
          return p
        }
        if (b.state === 'fly') {
          const t0 = b.t
          b.t = Math.min(1, (now - b.kickAt) / 1000 / b.flightT)
          b.mesh.position.copy(pos(b.t))
          b.mesh.rotation.x -= dt * 14; b.mesh.rotation.y += dt * 5
          if (b.mesh.userData.star) (b.mesh.material as THREE.MeshStandardMaterial).emissive.setHSL((now / 600) % 1, 1, 0.45)
          if (stage && b.kind === 'fire') {
            const sp = stage.toScreen(b.mesh.position)
            for (let n = 0; n < 2; n++) st.parts.push({ x: sp.x + rnd(-6, 6), y: sp.y + rnd(-6, 6), vx: rnd(-40, 40), vy: rnd(-160, -60), life: 0, max: 0.35, color: pick(['#FF4A00', '#FFB300', '#FFE14D']), size: st.r * sp.k * 0.5, star: false })
          }
          if (stage && b.t > 0.84) {
            let caught: { x: number; y: number } | null = null
            for (let k = 1; k <= 4 && !caught; k++) {
              const tt = Math.max(0.84, t0 + ((b.t - t0) * k) / 4)
              const sp = stage.toScreen(pos(tt))
              const reach = st.r * sp.k * 1.25 + st.r * 0.65
              if (hands.some(h => Math.hypot(h.x - sp.x, h.y - sp.y) < reach)) caught = sp
            }
            if (caught) onSave(b, now, caught.x, caught.y)
            else if (b.t >= 1) {
              b.state = 'goal'; b.doneAt = now; b.vel.set(0, 0, 2600); st.goals++; st.streak = 0; sfx.retry()
              if (now - st.lastSay > 2500) { st.lastSay = now; const l = sayLang(); setUi(u => ({ ...u, mood: 'encourage', bubble: l === 'en' ? 'So close! Next one!' : 'おしい！ つぎ いこう！' })) }
            }
          }
        } else if (b.state === 'saved') {
          b.vel.y -= 2400 * dt; b.mesh.position.addScaledVector(b.vel, dt); b.mesh.rotation.z += dt * 10
        } else if (b.state === 'goal') {
          b.mesh.position.addScaledVector(b.vel, dt)
          const r = (now - b.doneAt) / 1000
          if (r > 0.3) b.mesh.visible = false
          if (r < 0.4) { g.fillStyle = `rgba(255,255,255,${0.25 * (1 - r / 0.4)})`; g.fillRect(0, 0, cw, ch) }
        }
      }
      for (const b of st.balls) if ((b.state === 'saved' || b.state === 'goal') && now - b.doneAt > 1300) b.mesh.removeFromParent()
      st.balls = st.balls.filter(b => !((b.state === 'saved' || b.state === 'goal') && now - b.doneAt > 1300))

      // landing rings shrink as each ball arrives (timing cue)
      for (const b of st.balls) {
        if (b.state !== 'fly') continue
        g.strokeStyle = b.kind === 'star' ? `hsla(${(now / 3) % 360},90%,60%,${0.35 + 0.6 * b.t})` : b.kind === 'gold' ? `rgba(255,200,58,${0.35 + 0.6 * b.t})` : `rgba(255,255,255,${0.3 + 0.6 * b.t})`
        g.lineWidth = 6
        g.beginPath(); g.arc(b.target.x, b.target.y, st.r * (1.05 + 2.2 * (1 - b.t)), 0, Math.PI * 2); g.stroke()
      }
      if (fever) {
        const a = 0.25 + 0.15 * Math.sin(now / 120)
        const gr = g.createLinearGradient(0, 0, cw, ch)
        gr.addColorStop(0, `rgba(255,77,109,${a})`); gr.addColorStop(0.5, `rgba(255,225,77,${a})`); gr.addColorStop(1, `rgba(61,139,255,${a})`)
        g.strokeStyle = gr; g.lineWidth = 18; g.strokeRect(0, 0, cw, ch)
      }
      if (st.phase === 'play' && !fever && ui.fever) setUi(u => ({ ...u, fever: false }))

      // --- gloves on the hands
      if (stage) {
        const seen = new Set<string>()
        for (const h of hands) {
          seen.add(h.id)
          let gl = st.gloves.get(h.id)
          if (!gl) { gl = { obj: makeGlove(), pop: 0 }; stage.layer.add(gl.obj); st.gloves.set(h.id, gl) }
          const pe = Math.min(1, (now - gl.pop) / 300)
          gl.obj.visible = true
          gl.obj.position.copy(stage.toPlay(h.x, h.y)).setZ(40)
          gl.obj.rotation.set(0.15, 0, (h.id === 'L' ? 0.25 : -0.25) * (s.facing === 'user' ? 1 : -1))
          gl.obj.scale.setScalar(st.r * 0.72 * (pe < 1 ? 1 + 0.35 * Math.sin(pe * Math.PI) : 1))
        }
        for (const [id, gl] of st.gloves) if (!seen.has(id)) gl.obj.visible = false
        stage.render()
      }
      impact.current.draw(g,now)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, finish, onSave, shoot, s.facing, lang, ui.fever]) // eslint-disable-line react-hooks/exhaustive-deps

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    const st = S.current
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'stadium' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      st.kickers = [makeKicker(), makeKicker(), makeKicker()]
      stage.precompile([makeBall('normal'), makeBall('fire'), makeBall('gold'), makeKicker(), makeGlove(), makeGoalFrame(100, 100)])
      for (const k of st.kickers) { k.visible = true; stage.layer.add(k) }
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
    <MiniShell title={MINI_INFO.keeper.title} done={0} total={0} score={ui.score} timer={{ left: ui.left, total: DURATION, fever: ui.fever }} hideListen
      prompt={null} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => {}} onExit={exit} onBegin={begin}>
      {ui.count > 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-[120px] font-black text-white" style={{ textShadow: '0 6px 0 rgba(36,50,95,.5)' }}>{ui.count}</div>
        </div>
      )}
      {ui.banner && (
        <div className="pointer-events-none absolute inset-x-0 top-[28%] grid place-items-center">
          <div className="rounded-[26px] px-6 py-3 text-[clamp(30px,9vw,50px)] font-black text-white shadow-pop"
            style={{ background: ui.banner.startsWith('フィーバー') ? 'linear-gradient(90deg,#ff4d6d,#ff9f1c,#3ddc84,#3d8bff,#9b5cff)' : '#22c55e' }}>{ui.banner}</div>
        </div>
      )}
      {ui.fever && !ui.banner && (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-4 py-1 text-lg font-black text-white" style={{ background: 'linear-gradient(90deg,#ff4d6d,#ffe14d,#3ddc84,#3d8bff)' }}>FEVER ×2</div>
      )}
      {!ui.waiting && ui.left <= 5 && ui.left > 0 && (
        <div className="pointer-events-none absolute right-4 top-3 text-[56px] font-black text-white" style={{ textShadow: '0 4px 0 rgba(255,94,77,.8)' }}>{Math.ceil(ui.left)}</div>
      )}
    </MiniShell>
  )
}
