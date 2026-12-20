import { Impact } from '../lib/impact'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import { PRAISE_EN, PRAISE_JA, type Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { COLORS, NUMBERS, SHAPES, touchPrompt, wordLabel, type Word } from '../data/words'
import * as THREE from 'three'
import { burst, drawFloaters, drawParticles, easeOutBack, fitCanvas, pill, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { langFor, MINI_INFO, pickOther, saveMini, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { Stage3D } from '../three/stage'
import { makeHammer, makeIsland, makeMole, makeSign } from '../three/props'

const ROUNDS = 12
const HINT_AFTER = 7000
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

interface Round { target: Word; others: Word[]; lang: Lang }
interface Mole {
  w: Word; x: number; y: number; r: number; born: number; state: 'up' | 'hit' | 'miss' | 'down'; st: number; dwell: number; target: boolean
  /** 3D: root sits on the island's hole; pop holds the mole + sign that rise out of it */
  root: THREE.Group; island: THREE.Group; pop: THREE.Group; mole: THREE.Group; sign: THREE.Group
}

/** easy → harder: colours with 2 moles, then numbers/shapes with 3, then everything with 4 */
function buildPlan(mode: Mode): Round[] {
  const out: Round[] = []
  let prev = ''
  for (let i = 0; i < ROUNDS; i++) {
    const pool = i < 4 ? COLORS.slice(0, 6) : i < 8 ? (i % 2 ? NUMBERS.slice(0, 5) : SHAPES) : pick([COLORS, NUMBERS, SHAPES])
    const k = i < 4 ? 2 : i < 8 ? 3 : 4
    let t = pick(pool)
    while (t.id === prev) t = pick(pool)
    prev = t.id
    out.push({ target: t, others: pickOther(pool, [t], k - 1), lang: langFor(mode, i) })
  }
  return out
}

/** Spots within arm's reach around the child's shoulders, not on the face, not under the question card. */
function spots(f: Frame | null, cw: number, ch: number, k: number) {
  const b = f?.body ?? { cx: cw / 2, cy: ch * 0.5, S: cw * 0.24, noseY: ch * 0.35 }
  const r = Math.max(34, Math.min(58, b.S * 0.42))
  const top = 100 + r, bottom = ch - r * 1.6 - 70, left = r + 8, right = cw - r - 8
  const res: { x: number; y: number }[] = []
  for (let tries = 0; tries < 400 && res.length < k; tries++) {
    // mostly above/beside the shoulders (where hands naturally reach), sometimes lower at the sides
    const lower = Math.random() < 0.25
    const a = lower ? (Math.random() < 0.5 ? 0.25 : Math.PI - 0.25) + (Math.random() - 0.5) * 0.4 : -Math.PI * (0.06 + Math.random() * 0.88)
    const rad = b.S * (1.25 + Math.random() * 0.55)
    const x = Math.min(right, Math.max(left, b.cx + Math.cos(a) * rad))
    const y = Math.min(bottom, Math.max(top, b.cy + Math.sin(a) * rad))
    const faceY = b.noseY ?? b.cy - b.S * 0.8
    if (Math.hypot(x - b.cx, y - faceY) < r + b.S * 0.45) continue
    if (res.some(p => Math.hypot(p.x - x, p.y - y) < r * 2.4)) continue
    res.push({ x, y })
  }
  while (res.length < k) res.push({ x: left + Math.random() * (right - left), y: top + Math.random() * (bottom - top) })
  return { pts: res, r }
}

export function MoleGame({ mode }: { mode: Mode }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const plan = useMemo(() => buildPlan(mode), [mode])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ round: 0, score: 0, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true })
  const [prompt, setPrompt] = useState<{ show: string; lang: Lang; word: Word; key: number } | null>(null)
  const S = useRef({
    i: -1, phase: 'wait' as 'wait' | 'play' | 'between' | 'done', moles: [] as Mole[], parts: [] as Particle[], floats: [] as Floater[],
    cursors: new HandTracker(), stage: null as Stage3D | null, hammers: new Map<string, { obj: THREE.Group; swingAt: number }>(), frame: null as Frame | null, startAt: 0, hinted: false, handSeen: 0,
    score: 0, combo: 0, correct: 0, misses: 0, learned: [] as { word: Word; lang: Lang }[],
  })
  // test harness (dev server only): lets the browser test read where objects are
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current
  const say = useCallback((text: string, lang: Lang) => speak(text, { lang, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: lang === 'en' ? s.enVoice : s.jaVoice }), [s])

  const impact = useRef(new Impact('earth'))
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
      const r = saveMini(d, 'mole', st.score, st.misses)
      result = { game: 'mole', mode, score: st.score, correct: st.correct, misses: st.misses, total: ROUNDS, learned: st.learned, newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.misses === 0 ? 3 : st.misses <= 3 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  const startRound = useCallback((i: number) => {
    const st = S.current
    if (i >= ROUNDS) { finish(); return }
    const r = plan[i]
    const c = canvasRef.current!
    const words = [r.target, ...r.others].sort(() => Math.random() - 0.5)
    const { pts, r: rad } = spots(st.frame, c.clientWidth, c.clientHeight, words.length)
    const now = performance.now()
    for (const m of st.moles) m.root.removeFromParent()
    st.moles = words.map((w, k) => {
      const root = new THREE.Group(), pop = new THREE.Group()
      const island = makeIsland(); island.rotation.x = 0.5; island.scale.setScalar(0.001)
      const mole = makeMole(); mole.position.y = rad * 0.42; mole.scale.setScalar(rad * 0.8)
      const sign = makeSign(w); sign.position.y = rad * 1.55; sign.scale.setScalar(rad)
      pop.add(mole, sign); root.add(island, pop); root.visible = false
      st.stage?.layer.add(root)
      return { w, x: pts[k].x, y: pts[k].y, r: rad, born: now + k * 140, state: 'up' as const, st: now, dwell: 0, target: w.id === r.target.id, root, island, pop, mole, sign }
    })
    st.i = i; st.phase = 'play'; st.startAt = now; st.hinted = false
    const p = touchPrompt(r.target, r.lang)
    setPrompt({ show: p.show, lang: r.lang, word: r.target, key: i })
    setUi(u => ({ ...u, round: i, mood: 'idle', bubble: '' }))
    void say(p.say, r.lang)
  }, [finish, plan, say])

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    setUi(u => ({ ...u, waiting: false }))
    startRound(0)
  }, [startRound])

  const hit = useCallback((m: Mole, now: number) => {
    const st = S.current
    const r = plan[st.i]
    if (m.target) {
      st.phase = 'between'
      m.state = 'hit'; m.st = now
      for (const hm of st.hammers.values()) hm.swingAt = now
      for (const o of st.moles) if (o !== m && o.state === 'up') { o.state = 'down'; o.st = now + 250 }
      const fast = now - st.startAt < 3000
      st.combo++
      const pts = 10 + (fast ? 5 : 0) + (st.combo >= 3 ? 5 : 0)
      impact.current.hit(m.x,m.y); st.score += pts; st.correct++
      if (!st.learned.some(l => l.word.id === r.target.id && l.lang === r.lang)) st.learned.push({ word: r.target, lang: r.lang })
      burst(st.parts, m.x, m.y, ['#FFC93C', '#FF5E4D', '#22C3A6', '#3D8BFF', '#fff'], 28)
      st.floats.push({ x: m.x, y: m.y - m.r * 1.3, text: `+${pts}`, born: now, color: '#FF5E4D', size: 30 })
      if (st.combo >= 3) st.floats.push({ x: m.x, y: m.y - m.r * 2, text: `${st.combo} コンボ!`, born: now + 120, color: '#8B6CFF', size: 22 })
      sfx.success(); setTimeout(() => sfx.coin(), 220)
      const praise = r.lang === 'en' ? pick(PRAISE_EN) : pick(PRAISE_JA)
      const word = wordLabel(r.target, r.lang)
      setUi(u => ({ ...u, score: st.score, mood: 'happy', bubble: `${word}！ ${praise}`, bounce: u.bounce + 1 }))
      const sayText = r.lang === 'en' ? `${r.target.en}! ${praise}` : `${r.target.jaSay}！ ${praise}`
      void Promise.all([say(sayText, r.lang), new Promise(res => setTimeout(res, 1300))]).then(() => { if (S.current.phase === 'between') startRound(st.i + 1) })
    } else {
      m.state = 'miss'; m.st = now
      st.combo = 0; st.misses++
      sfx.retry()
      const msg = r.lang === 'en' ? `That's ${m.w.en}!` : `それは「${m.w.ja}」だよ`
      setUi(u => ({ ...u, mood: 'encourage', bubble: msg }))
      void say(r.lang === 'en' ? `That's ${m.w.en}.` : `それは ${m.w.jaSay} だよ`, r.lang).then(() => {
        if (S.current.phase === 'play' && S.current.i === st.i) void say(touchPrompt(r.target, r.lang).say, r.lang)
      })
    }
  }, [plan, say, startRound])

  // render + game loop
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

      if (st.phase === 'wait') {
        st.handSeen = hands.length ? st.handSeen + dt : 0
        if (st.handSeen > 0.8) begin()
      }
      if (st.phase === 'play') {
        if (!st.hinted && now - st.startAt > HINT_AFTER) {
          st.hinted = true
          const r = plan[st.i]
          setUi(u => ({ ...u, mood: 'think', bubble: r.lang === 'en' ? 'Look! It is shining!' : 'ひかってる もぐらだよ！' }))
          void say(touchPrompt(r.target, r.lang).say, r.lang)
        }
        for (const m of st.moles) {
          if (m.state !== 'up' || now - m.born < 350) continue
          // generous hit area (the whole sign + a margin); a quick bop is enough
          const inside = hands.some(h => Math.hypot(h.x - m.x, h.y - m.y) < m.r * 1.4)
          m.dwell = inside ? m.dwell + dt : Math.max(0, m.dwell - dt * 2)
          if (m.dwell >= 0.07) { hit(m, now); break }
        }
      }

      const stage = st.stage
      if (stage) stage.resize(cw, ch)
      for (const m of st.moles) {
        const t = now - m.born
        const r = m.r
        m.root.visible = t >= 0
        if (t < 0) continue
        if (stage) m.root.position.copy(stage.toPlay(m.x, m.y + r * 1.55))
        // island pops in, then the mole rises out of the hole
        m.island.scale.setScalar(r * 0.95 * Math.max(0.001, easeOutBack(Math.min(1, t / 260))))
        let rise = easeOutBack(Math.min(1, Math.max(0, (t - 80) / 320)))
        let wobble = 0, squash = 1, signScale = 1, signSpin = 0
        if (m.state === 'down') { const e = Math.min(1, (now - m.st) / 300); rise = 1 - e; m.island.scale.setScalar(r * 0.95 * Math.max(0.001, 1 - Math.max(0, e - 0.4) / 0.6)) }
        if (m.state === 'miss') { const e = (now - m.st) / 1000; wobble = Math.sin(e * 34) * 0.25 * Math.max(0, 1 - e); if (e > 0.9) { m.state = 'down'; m.st = now } }
        if (m.state === 'hit') { const e = Math.min(1, (now - m.st) / 600); squash = 1 - 0.45 * Math.sin(Math.min(1, e * 3) * Math.PI); signScale = 1 + e * 0.5; signSpin = e * Math.PI * 2; if (e > 0.75) signScale *= Math.max(0.001, 1 - (e - 0.75) / 0.25) }
        m.pop.position.y = (rise - 1) * r * 2.2
        m.pop.scale.setScalar(Math.max(0.001, 0.3 + 0.7 * Math.min(1, rise)))
        m.pop.rotation.z = wobble
        m.mole.scale.set(r * 0.8 * (2 - squash), r * 0.8 * squash, r * 0.8)
        m.sign.scale.setScalar(r * signScale); m.sign.rotation.y = signSpin
        // 2D overlay: hint glow, touch progress, word labels
        if (m.state === 'up' && m.target && st.phase === 'play' && st.hinted) {
          g.strokeStyle = '#FFE14D'; g.lineWidth = 7 + Math.sin(now / 120) * 3
          g.beginPath(); g.arc(m.x, m.y, r + 12, 0, Math.PI * 2); g.stroke()
        }
        if (m.dwell > 0 && m.state === 'up') {
          g.strokeStyle = '#22C3A6'; g.lineWidth = 7
          g.beginPath(); g.arc(m.x, m.y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, m.dwell / 0.07)); g.stroke()
        }
        if ((m.state === 'miss' || m.state === 'hit') && st.i >= 0) {
          pill(g, wordLabel(m.w, plan[st.i].lang), m.x, m.y - r - 30, Math.max(18, r * 0.5), m.state === 'hit' ? '#FFC93C' : '#fff', '#24325F')
        }
      }
      for (const m of st.moles) if (m.state === 'down' && now - m.st > 400) m.root.removeFromParent()
      st.moles = st.moles.filter(m => !(m.state === 'down' && now - m.st > 400))

      // a toy hammer in each hand; it swings when a mole is bopped
      if (stage) {
        const seen = new Set<string>()
        const size = Math.max(24, (st.frame?.body?.S ?? cw * 0.22) * 0.34)
        for (const h of hands) {
          seen.add(h.id)
          let hm = st.hammers.get(h.id)
          if (!hm) { hm = { obj: makeHammer(), swingAt: 0 }; stage.layer.add(hm.obj); st.hammers.set(h.id, hm) }
          const e = Math.min(1, (now - hm.swingAt) / 260)
          const swing = e < 1 ? Math.sin(e * Math.PI) * 1.1 : 0
          hm.obj.visible = true
          hm.obj.position.copy(stage.toPlay(h.x, h.y)).setZ(80)
          hm.obj.rotation.set(0.25, h.id === 'L' ? -0.3 : 0.3, (h.id === 'L' ? 0.55 : -0.55) * (1 - swing) + (h.id === 'L' ? -1 : 1) * swing * 0.6)
          hm.obj.scale.setScalar(size)
        }
        for (const [id, hm] of st.hammers) if (!seen.has(id)) hm.obj.visible = false
        stage.render()
      }
      impact.current.draw(g,now)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, hit, plan, say])

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  // WebGL stage: the garden world in game view, or transparent over the camera image
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'garden' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      // build the models once and compile their shaders before play (no hitch when moles appear)
      stage.precompile([makeIsland(), makeMole(), ...plan.flatMap(r => [r.target, ...r.others]).map(w => makeSign(w)), makeHammer()])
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
    <MiniShell title={MINI_INFO.mole.title} done={ui.round + (S.current.phase === 'between' ? 1 : 0)} total={ROUNDS} score={ui.score}
      prompt={ui.waiting ? null : prompt} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => { const r = plan[S.current.i]; if (r) void say(touchPrompt(r.target, r.lang).say, r.lang) }}
      onExit={exit} onBegin={begin} />
  )
}
