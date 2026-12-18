import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PoseLandmarker, type HandLandmarker } from '@mediapipe/tasks-vision'
import { useStore } from '../App'
import { BodyFigure } from '../components/BodyFigure'
import { Confetti } from '../components/Confetti'
import { Mascot, type Mood } from '../components/Mascot'
import { BigButton, Icon, IconButton, Modal, tapFx } from '../components/ui'
import { ACTIONS, PRAISE_EN, PRAISE_JA, PRAISE_JA_SAY, RETRY_EN, RETRY_JA, type ActionId, type Lang } from '../data/actions'
import { STAGES, type Mode } from '../data/stages'
import { analyze, FaceAnchor, handsFromLandmarker, Smoother, Tracker, type HandSet, type LM, type Missing } from '../lib/detect'
import { buildQueue, CLEAR_BONUS, levelFor, PERFECT_BONUS, pointsFor, starsFor, type Question } from '../lib/game'
import { sfx } from '../lib/sfx'
import { hasVoice, speak, stopSpeech } from '../lib/speech'
import { camErrorKind, loadHands, loadPose, openCamera, type CamError } from '../lib/vision'
import { World3D } from '../components/World3D'

export interface GameResult {
  mode: Mode; stage: number; score: number; correct: number; misses: number; total: number
  stars: number; newStickers: string[]; perfect: boolean; unlockedNext: boolean; learned: { action: ActionId; lang: Lang }[]
}

type Phase = 'intro' | 'loading' | 'error' | 'waiting' | 'prompt' | 'success' | 'finished'

// Test harness only (dev server with ?mock): landmarks come from window.__mockPose instead of the model.
// Production builds strip this (import.meta.env.DEV is false) — recognition is never faked in the real app.
const MOCK = import.meta.env.DEV && new URLSearchParams(location.search).has('mock')

const TARGET_POINTS: Record<ActionId, number[]> = {
  head: [0], nose: [0], mouth: [9, 10], ears: [7, 8], cheeks: [9, 10], shoulders: [11, 12], tummy: [23, 24], knees: [25, 26],
  rightHand: [16], leftHand: [15], bothHands: [15, 16], armsOut: [15, 16], squat: [23, 24], oneLeg: [27, 28], clap: [15, 16],
}
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

export function Game({ mode, stage }: { mode: Mode; stage: number }) {
  const { save, update, go } = useStore()
  const st = STAGES[stage - 1]
  const settings = save.settings
  const level = useMemo(() => levelFor(save, mode), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [queue, setQueue] = useState<Question[]>(() => buildQueue(save, mode, stage, level))
  const queueRef = useRef(queue)
  queueRef.current = queue
  const [qi, setQi] = useState(0)
  const [phase, setPhaseState] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p) }
  const [camErr, setCamErr] = useState<CamError | null>(null)
  const [loadPct, setLoadPct] = useState(0)
  const [ui, setUi] = useState<{ progress: number; missing: Missing; claps: number; fps: number }>({ progress: 0, missing: 'none', claps: 0, fps: 0 })
  const [mood, setMood] = useState<Mood>('idle')
  const [bubble, setBubble] = useState('')
  const [burst, setBurst] = useState(0)
  const [hint, setHint] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [floatPts, setFloatPts] = useState<{ k: number; v: number } | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)

  const stats = useRef({ score: 0, correct: 0, misses: 0, streak: 0, maxStreak: 0, missedQ: false, retries: 0, askedAt: 0, hinted: false, learned: [] as { action: ActionId; lang: Lang }[] })
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const poseRef = useRef<PoseLandmarker | null>(null)
  const handRef = useRef<HandLandmarker | null>(null)
  const tracker = useRef(new Tracker('head', 0.5, st.pool, settings.sensitivity === 'easy' ? 1.2 : 1))
  const smoother = useRef(new Smoother(0.55))
  const qiRef = useRef(0)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const lastBodySeen = useRef(0)

  const q = queue[qi]
  const act = q ? ACTIONS[q.action] : ACTIONS.head
  const voiceOk = settings.voice && hasVoice(q?.lang ?? 'en')

  const say = useCallback((text: string, lang: Lang) => {
    const s = settingsRef.current
    return speak(text, { lang, volume: s.volume, rate: s.rate, voiceURI: lang === 'en' ? s.enVoice : s.jaVoice, enabled: s.voice })
  }, [])

  const promptText = (qq: Question) => (qq.lang === 'en' ? ACTIONS[qq.action].en : ACTIONS[qq.action].jaSay)

  // ---------- question flow ----------
  const ask = useCallback((i: number) => {
    const qq = queueRef.current[i]
    if (!qq) return
    qiRef.current = i
    setQi(i)
    const a = ACTIONS[qq.action]
    const sens = settingsRef.current.sensitivity === 'easy'
    tracker.current.scale = sens ? 1.2 : 1
    tracker.current.reset(qq.action, a.hold * (sens ? 0.85 : 1), st.pool)
    stats.current.missedQ = false
    stats.current.hinted = false
    stats.current.askedAt = performance.now()
    setHint(false); setElapsed(0); setMood('idle'); setBubble('')
    setPhase('prompt')
    if (a.fine) void loadHands().then(h => { handRef.current = h })
    void say(promptText(qq), qq.lang)
  }, [say, st.pool])

  const finish = useCallback(() => {
    setPhase('finished')
    stopSpeech()
    const s = stats.current
    const total = queueRef.current.length
    const perfect = s.misses === 0
    const bonus = CLEAR_BONUS + (perfect ? PERFECT_BONUS : 0)
    const score = s.score + bonus
    const stars = starsFor(s.misses)
    let result!: GameResult
    update(d => {
      const owned = new Set(d.stickers)
      const earned: string[] = []
      const give = (id: string, cond: boolean) => { if (cond && !owned.has(id)) { owned.add(id); earned.push(id) } }
      const unlockedNext = d.unlocked[mode] === stage && stage < 5
      const unlocked = { ...d.unlocked, [mode]: Math.max(d.unlocked[mode], Math.min(6, stage + 1)) }
      give(st.sticker, true)
      give('heart', perfect)
      give('rainbow', s.maxStreak >= 5)
      give('rocket', mode === 'en' && unlocked.en >= 6)
      give('sun', mode === 'ja' && unlocked.ja >= 6)
      give('trophy', mode === 'mix' && unlocked.mix >= 6)
      give('flower', d.plays + 1 >= 10)
      give('medal', d.points + score >= 1000)
      const key = `${mode}-${stage}`
      result = { mode, stage, score, correct: s.correct, misses: s.misses, total, stars, newStickers: earned, perfect, unlockedNext, learned: s.learned }
      return {
        ...d,
        points: d.points + score,
        stickers: [...owned],
        newStickers: [...new Set([...d.newStickers, ...earned])],
        unlocked,
        stars: { ...d.stars, [key]: Math.max(d.stars[key] ?? 0, stars) },
        plays: d.plays + 1,
        bestStreak: Math.max(d.bestStreak, s.maxStreak),
        history: [...d.history, { at: Date.now(), mode, stage, score, correct: s.correct, misses: s.misses }].slice(-60),
      }
    })
    setTimeout(() => go({ name: 'clear', result }), 350)
  }, [go, mode, stage, st.sticker, update])

  const recordMastery = useCallback((qq: Question, missed: boolean) => {
    update(d => {
      const cur = d.mastery[qq.action]?.[qq.lang] ?? { c: 0, m: 0, last: 0 }
      const next = { c: cur.c + 1, m: cur.m + (missed ? 1 : 0), last: Date.now() }
      return { ...d, mastery: { ...d.mastery, [qq.action]: { ...d.mastery[qq.action], [qq.lang]: next } } }
    })
  }, [update])

  const requeue = useCallback((qq: Question) => {
    // a word the child found hard comes back once more at the end (max 3 extra), never as a penalty
    if (qq.retry || stats.current.retries >= 3) return
    stats.current.retries++
    setQueue(prev => { const n = [...prev, { ...qq, retry: true }]; queueRef.current = n; return n })
  }, [])

  const next = useCallback(() => {
    const i = qiRef.current + 1
    if (i < queueRef.current.length) ask(i)
    else finish()
  }, [ask, finish])

  const onSuccess = useCallback(async () => {
    if (phaseRef.current !== 'prompt') return
    setPhase('success')
    stopSpeech()
    const s = stats.current
    const qq = queueRef.current[qiRef.current]
    s.streak++
    s.maxStreak = Math.max(s.maxStreak, s.streak)
    s.correct++
    const pts = pointsFor(s.streak)
    s.score += pts
    if (!s.learned.some(l => l.action === qq.action && l.lang === qq.lang)) s.learned.push({ action: qq.action, lang: qq.lang })
    if (s.missedQ) requeue(qq)
    recordMastery(qq, s.missedQ)
    sfx.success()
    setTimeout(() => sfx.coin(), 260)
    setBurst(b => b + 1)
    setFloatPts({ k: Date.now(), v: pts })
    setMood('happy')
    const praise = qq.lang === 'en' ? pick(PRAISE_EN) : pick(PRAISE_JA)
    setBubble(praise)
    const sayP = qq.lang === 'en' ? praise : PRAISE_JA_SAY[PRAISE_JA.indexOf(praise)] ?? praise
    await Promise.all([say(sayP, qq.lang), new Promise(r => setTimeout(r, 1700))])
    if ((phaseRef.current as Phase) === 'success') next()
  }, [next, recordMastery, requeue, say])

  const onWrong = useCallback(async (other: ActionId) => {
    const s = stats.current
    const i0 = qiRef.current
    const qq = queueRef.current[i0]
    if (!s.missedQ) { s.missedQ = true; s.misses++ }
    s.streak = 0
    sfx.retry()
    setMood('encourage')
    const o = ACTIONS[other]
    setBubble(qq.lang === 'en' ? `${pick(RETRY_EN)} That's “${o.enWord}”.` : `おしい！ それは「${o.jaWord}」だよ`)
    setHint(true)
    await say(qq.lang === 'en' ? pick(RETRY_EN) : pick(RETRY_JA), qq.lang)
    if (phaseRef.current === 'prompt' && qiRef.current === i0) {
      await say(promptText(qq), qq.lang)
      setMood('idle')
    }
  }, [say])

  const skip = useCallback(() => {
    if (phaseRef.current !== 'prompt') return
    const s = stats.current
    const qq = queueRef.current[qiRef.current]
    if (!s.missedQ) { s.missedQ = true; s.misses++ }
    s.streak = 0
    recordMastery(qq, true)
    requeue(qq)
    stopSpeech()
    next()
  }, [next, recordMastery, requeue])

  const showHint = useCallback(() => {
    const qq = queueRef.current[qiRef.current]
    if (!qq) return
    setHint(true)
    stats.current.hinted = true
    setMood('think')
    setBubble(ACTIONS[qq.action].hint)
    void say(ACTIONS[qq.action].hint, 'ja').then(() => { if (phaseRef.current === 'prompt') void say(promptText(qq), qq.lang) })
  }, [say])

  // auto hint + elapsed timer
  useEffect(() => {
    if (phase !== 'prompt') return
    const delay = level === 'easy' ? 9 : level === 'normal' ? 13 : 18
    const id = setInterval(() => {
      const e = (performance.now() - stats.current.askedAt) / 1000
      setElapsed(e)
      if (e > delay && !stats.current.hinted) showHint()
    }, 500)
    return () => clearInterval(id)
  }, [phase, qi, level, showHint])

  // ---------- camera + model ----------
  const start = useCallback(async () => {
    tapFx()
    setPhase('loading')
    setCamErr(null)
    try {
      const camP = openCamera(settingsRef.current.facing).catch(e => { if (MOCK) return null; throw e })
      const poseP = MOCK ? Promise.resolve(null) : loadPose((got, total) => setLoadPct(total ? got / total : 0))
      // fine face-touch questions use Hand Landmarker too: start that download in the background
      if (queueRef.current.some(x => ACTIONS[x.action].fine)) void loadHands().then(h => { handRef.current = h })
      let stream: MediaStream | null
      try { stream = await camP } catch (e) {
        setCamErr((e as { kind?: CamError }).kind ?? camErrorKind(e)); setPhase('error'); return
      }
      try { poseRef.current = await poseP } catch (e) {
        console.error(e); stream?.getTracks().forEach(t => t.stop()); setCamErr('model'); setPhase('error'); return
      }
      streamRef.current = stream
      const v = videoRef.current!
      if (stream) { v.srcObject = stream; await v.play().catch(() => {}) }
      lastBodySeen.current = 0
      setPhase('waiting')
      void say(mode === 'en' ? "Let's play! Stand in front of the camera." : 'カメラの 前に 立ってね！', mode === 'en' ? 'en' : 'ja')
    } catch (e) {
      console.error(e); setCamErr('unknown'); setPhase('error')
    }
  }, [mode, say])

  // stop camera when leaving
  useEffect(() => () => {
    stopSpeech()
    streamRef.current?.getTracks().forEach(t => t.stop())
  }, [])

  // ---------- detection loop ----------
  useEffect(() => {
    if (phase === 'intro' || phase === 'loading' || phase === 'error') return
    let raf = 0
    let lastVideoTime = -1
    let nextAt = 0
    let lastUi = 0
    let frames = 0, fpsT = performance.now(), fps = 0
    let handFrame = 0
    let cachedHands: HandSet[] | undefined
    const anchor = new FaceAnchor()
    let waitingSince = 0
    let lastClaps = 0, lastProgress = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now()
      const v = videoRef.current
      if (now < nextAt) return
      let lm: LM[] | undefined
      let w = 640, h = 480
      if (MOCK) {
        lm = (window as unknown as { __mockPose?: LM[] }).__mockPose
        w = 480; h = 640
      } else {
        if (!v || v.readyState < 2 || !poseRef.current || v.currentTime === lastVideoTime) return
        lastVideoTime = v.currentTime
        w = v.videoWidth; h = v.videoHeight
        const t0 = performance.now()
        const res = poseRef.current.detectForVideo(v, t0)
        lm = res.landmarks[0]
        const qq = queueRef.current[qiRef.current]
        if (qq && ACTIONS[qq.action].fine && handRef.current && phaseRef.current === 'prompt') {
          // every frame while a face-touch question is up (fingertips near the face move fast)
          const hr = handRef.current.detectForVideo(v, t0 + 0.5)
          const found = handsFromLandmarker(hr.landmarks, w, h)
          if (found.length) { cachedHands = found; handFrame = 0 } else if (++handFrame > 4) cachedHands = undefined
        } else cachedHands = undefined
        const cost = performance.now() - t0
        nextAt = now + Math.max(30, cost * 1.4) // stay responsive on slow phones
      }
      frames++
      if (now - fpsT > 1000) { fps = frames; frames = 0; fpsT = now }
      const smooth = smoother.current.push(lm)
      const body = anchor.apply(analyze(smooth, w, h, cachedHands), now)
      draw(smooth, w, h)

      const ph = phaseRef.current
      if (ph === 'waiting') {
        if (body?.hasUpper) { waitingSince ||= now; if (now - waitingSince > 900) ask(0) } else waitingSince = 0
      }
      let r = { progress: 0, missing: 'none' as Missing, claps: 0 }
      if (ph === 'prompt' && now - stats.current.askedAt > 300) {
        const tr = tracker.current.update(body, now)
        r = tr
        if (tr.done) void onSuccess()
        else if (tr.wrong) void onWrong(tr.wrong)
        if (tr.claps > lastClaps) sfx.clap()
        lastClaps = tr.claps; lastProgress = tr.progress
      }
      if (now - lastUi > 90) { lastUi = now; setUi(u => (u.progress === r.progress && u.missing === r.missing && u.claps === r.claps && u.fps === fps ? u : { ...r, fps })) }
    }
    const draw = (lm: LM[] | undefined, vw: number, vh: number) => {
      const c = canvasRef.current, box = boxRef.current
      if (!c || !box) return
      const cw = box.clientWidth, ch = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
      if (c.width !== cw * dpr || c.height !== ch * dpr) { c.width = cw * dpr; c.height = ch * dpr }
      const g = c.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, cw, ch)
      const gameView = settingsRef.current.view !== 'camera'
      if (!lm) return
      if (!gameView && !settingsRef.current.skeleton && phaseRef.current !== 'waiting') return
      // game view: fit the camera frame below the question card
      const top = gameView ? 150 : 0, ah = ch - top
      const sc = Math.max(cw / vw, ah / vh)
      const ox = (cw - vw * sc) / 2, oy = top + (ah - vh * sc) / 2
      const mirror = settingsRef.current.facing === 'user'
      const P = (i: number) => { const x = lm[i].x * vw * sc + ox; return { x: mirror ? cw - x : x, y: lm[i].y * vh * sc + oy, v: lm[i].visibility ?? 1 } }
      if (gameView) {
        // game world: only glowing dots show where the child's hands are
        for (const [w, ix] of [[15, 19], [16, 20]]) {
          const a = P(w), b = P(ix)
          if (a.v < 0.3) continue
          const x = b.v >= 0.3 ? (a.x + b.x) / 2 : a.x, y = b.v >= 0.3 ? (a.y + b.y) / 2 : a.y
          const glow = g.createRadialGradient(x, y, 4, x, y, 34)
          glow.addColorStop(0, 'rgba(255,230,90,.9)'); glow.addColorStop(1, 'rgba(255,230,90,0)')
          g.fillStyle = glow; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.fill()
          g.fillStyle = '#FFD23C'; g.strokeStyle = '#fff'; g.lineWidth = 4
          g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill(); g.stroke()
        }
      } else {
      g.lineCap = 'round'
      g.lineWidth = 7
      g.strokeStyle = 'rgba(255,255,255,.75)'
      for (const { start: a, end: b } of PoseLandmarker.POSE_CONNECTIONS) {
        if (a < 11 || b < 11 || a > 28 || b > 28) continue
        const p = P(a), q2 = P(b)
        if (p.v < 0.5 || q2.v < 0.5) continue
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q2.x, q2.y); g.stroke()
      }
      for (const i of [15, 16, 19, 20]) {
        const p = P(i); if (p.v < 0.3) continue
        g.fillStyle = '#FFC93C'; g.beginPath(); g.arc(p.x, p.y, i > 16 ? 7 : 11, 0, Math.PI * 2); g.fill()
      }
      }
      const qq = queueRef.current[qiRef.current]
      if (qq && phaseRef.current === 'prompt') {
        const pr = lastProgress
        for (const i of TARGET_POINTS[qq.action]) {
          const p = P(i); if (p.v < 0.4) continue
          const pulse = 18 + 6 * Math.sin(performance.now() / 180)
          g.lineWidth = 6
          g.strokeStyle = pr > 0 ? '#22C3A6' : 'rgba(255,94,77,.95)'
          g.beginPath(); g.arc(p.x, p.y - (qq.action === 'head' ? 40 : 0), pulse, 0, Math.PI * 2); g.stroke()
        }
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase === 'intro' || phase === 'loading' || phase === 'error']) // eslint-disable-line react-hooks/exhaustive-deps

  const exit = () => { stopSpeech(); go({ name: 'stages', mode }) }

  // ---------- render ----------
  const big = q ? (q.lang === 'en' ? act.en.toUpperCase() : act.jaShow) : ''
  const showSub = q && (q.lang === 'ja' || level !== 'hard' || hint || phase === 'success')
  const sub = q ? (q.lang === 'en' ? act.jaShow : act.en) : ''
  const done = queue.length ? Math.min(qi + (phase === 'success' ? 1 : 0), queue.length) : 0
  const ring = 2 * Math.PI * 44

  return (
    <div className="safe fixed inset-0 flex flex-col gap-2 bg-ink text-white">
      {/* top bar */}
      <div className="flex items-center gap-2">
        <IconButton label="やめる" onClick={() => setConfirmExit(true)} color="rgba(255,255,255,.14)" className="!w-12 !h-12 !shadow-none">{Icon.home(26)}</IconButton>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-black opacity-80">STAGE {stage}・{st.title}</div>
          <div className="mt-1 flex gap-1" aria-label={`${done} / ${queue.length} もん`}>
            {queue.map((_, i) => <div key={i} className="h-2.5 flex-1 rounded-full" style={{ background: i < done ? '#FFC93C' : 'rgba(255,255,255,.22)' }} />)}
          </div>
        </div>
        <div className="relative flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-black text-ink">
          {Icon.star(20)} <span className="tabular-nums">{stats.current.score}</span>
          <AnimatePresence>
            {floatPts && <motion.span key={floatPts.k} className="absolute -bottom-7 right-1 text-lg font-black text-sun" initial={{ y: 0, opacity: 1 }} animate={{ y: 18, opacity: 0 }} transition={{ duration: 1.1 }}>+{floatPts.v}</motion.span>}
          </AnimatePresence>
        </div>
      </div>

      {/* camera stage */}
      <div ref={boxRef} className="relative flex-1 overflow-hidden rounded-[28px] bg-[#101736]">
        {settings.view !== 'camera' && <World3D kind="meadow" />}
        {/* the camera keeps running for recognition; in game view its image is simply not shown */}
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ transform: settings.facing === 'user' ? 'scaleX(-1)' : undefined, opacity: settings.view !== 'camera' ? 0 : 1 }} />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

        {/* question card */}
        <AnimatePresence mode="wait">
          {q && (phase === 'prompt' || phase === 'success') && (
            <motion.div key={qi} className="absolute inset-x-3 top-3 rounded-[26px] bg-white px-4 py-3 text-center text-ink shadow-pop"
              initial={{ y: -40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: phase === 'success' ? 1.04 : 1 }} exit={{ y: -30, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <div className="flex items-center justify-center gap-2 text-[12px] font-black">
                <span className="rounded-full px-2 py-0.5 text-white" style={{ background: q.lang === 'en' ? '#3D8BFF' : '#FF5E4D' }}>{q.lang === 'en' ? 'English' : 'にほんご'}</span>
                {!voiceOk && <span className="flex items-center gap-1 text-ink/60">{Icon.mute(16)} おとなし</span>}
              </div>
              <div className="mt-1 font-black leading-[1.08]" style={{ fontSize: q.lang === 'en' ? 'clamp(28px, 8.4vw, 50px)' : 'clamp(28px, 8vw, 48px)' }}>{big}</div>
              {showSub && <div className="mt-1 text-[17px] font-extrabold text-ink/65">{sub}</div>}
            </motion.div>
          )}
        </AnimatePresence>

        {/* success word */}
        <AnimatePresence>
          {phase === 'success' && q && (
            <motion.div key={'ok' + burst} className="absolute inset-0 grid place-items-center"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Confetti />
              <motion.div className="rounded-[30px] bg-sun px-7 py-4 text-center text-ink shadow-pop"
                initial={{ scale: 0.3, rotate: -8 }} animate={{ scale: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}>
                <div className="text-[clamp(34px,10vw,60px)] font-black leading-none">{q.lang === 'en' ? act.enWord : act.jaWord}</div>
                <div className="mt-2 text-xl font-black">{q.lang === 'en' ? `= ${act.jaWord}` : `= ${act.enWord}`}</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* status overlays */}
        {phase === 'prompt' && ui.missing !== 'none' && (
          <div className="absolute inset-x-0 top-1/2 flex justify-center">
            <div className="rounded-full bg-black/60 px-5 py-2 text-center text-lg font-black">
              {ui.missing === 'person' ? 'カメラの まえに たってね' : ui.missing === 'legs' ? 'もうすこし さがって、あしまで うつしてね' : ui.missing === 'face' ? 'おかおが みえるように してね' : 'からだが みえるように してね'}
            </div>
          </div>
        )}
        {q?.action === 'clap' && phase === 'prompt' && (
          <div className="absolute right-3 top-1/2 rounded-2xl bg-white px-3 py-1 text-2xl font-black text-ink">パン {ui.claps}/2</div>
        )}
        {phase === 'waiting' && (
          <div className="absolute inset-0 grid place-items-center bg-black/25 p-6 text-center">
            <div>
              <div className="mx-auto w-fit rounded-[26px] bg-white/95 p-3"><BodyFigure action="idle" size={90} /></div>
              <p className="mt-3 text-2xl font-black">カメラの まえに たってね</p>
              <p className="mt-1 font-bold opacity-90">あたまから おなかまで うつると はじまるよ</p>
              <button onClick={() => { tapFx(); ask(0) }} className="mt-4 rounded-full bg-white/20 px-5 py-2 font-black">すぐ はじめる</button>
            </div>
          </div>
        )}
        {phase === 'intro' && <CameraIntro onStart={start} />}
        {phase === 'loading' && (
          <div className="absolute inset-0 grid place-items-center bg-[#2C3B73]/90 p-6 text-center">
            <div>
              <Mascot mood="think" size={110} />
              <p className="mt-3 text-2xl font-black">じゅんび ちゅう…</p>
              <div className="mx-auto mt-3 h-4 w-56 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-sun transition-[width]" style={{ width: `${Math.max(8, loadPct * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm font-bold opacity-80">カメラと AI を よみこんでいるよ {loadPct ? `${Math.round(loadPct * 100)}%` : ''}</p>
            </div>
          </div>
        )}
        {phase === 'error' && camErr && <CameraError kind={camErr} onRetry={start} onBack={exit} />}

        {/* mascot + bubble */}
        {(phase === 'prompt' || phase === 'success') && (
          <div className="pointer-events-none absolute bottom-2 left-1 flex items-end">
            <Mascot mood={mood} size={92} bounceKey={burst} />
            <AnimatePresence>
              {bubble && (
                <motion.div key={bubble} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
                  className="mb-16 -ml-2 max-w-[48vw] rounded-[20px] rounded-bl-md bg-white px-3 py-2 text-[15px] font-black leading-snug text-ink shadow-popsm">
                  {bubble}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* target figure + hold ring */}
        {q && (phase === 'prompt' || phase === 'success') && (level !== 'hard' || hint || phase === 'success') && (
          <motion.div className="absolute bottom-2 right-2" animate={{ scale: hint ? 1.15 : 1 }} style={{ transformOrigin: 'bottom right' }}>
            <div className="relative grid h-[112px] w-[112px] place-items-center rounded-full bg-white">
              <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="44" fill="none" stroke="#EEF0F6" strokeWidth="8" />
                <circle cx="50" cy="50" r="44" fill="none" stroke="#22C3A6" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={ring} strokeDashoffset={ring * (1 - (phase === 'success' ? 1 : ui.progress))} style={{ transition: 'stroke-dashoffset .1s' }} />
              </svg>
              <BodyFigure action={q.action} size={70} />
            </div>
          </motion.div>
        )}
      </div>

      {/* controls */}
      <div className="flex items-center justify-center gap-3 pb-1">
        <button onClick={() => { tapFx(); if (q) void say(promptText(q), q.lang) }} disabled={phase !== 'prompt'}
          className="btn3d flex h-16 flex-1 max-w-[200px] items-center justify-center gap-2 rounded-[22px] bg-sky text-lg font-black disabled:opacity-40" aria-label="もういちど きく">
          {Icon.speaker()} きく
        </button>
        <button onClick={() => { tapFx(); showHint() }} disabled={phase !== 'prompt'}
          className="btn3d flex h-16 flex-1 max-w-[200px] items-center justify-center gap-2 rounded-[22px] bg-sun text-lg font-black text-ink disabled:opacity-40" aria-label="ヒント">
          {Icon.bulb()} ヒント
        </button>
        <button onClick={() => { tapFx(); skip() }} disabled={phase !== 'prompt'}
          className={`btn3d flex h-16 w-16 items-center justify-center rounded-[22px] text-white disabled:opacity-40 ${elapsed > 15 ? 'bg-mint animate-pulse' : 'bg-white/15'}`} aria-label="つぎの もんだいへ">
          {Icon.next(26)}
        </button>
      </div>
      {import.meta.env.DEV && <div className="absolute bottom-1 left-2 text-[10px] opacity-50">{ui.fps}fps lvl:{level}</div>}

      {confirmExit && (
        <Modal onClose={() => setConfirmExit(false)}>
          <div className="text-center text-ink">
            <Mascot mood="think" size={90} />
            <p className="mt-2 text-2xl font-black">おわりに する？</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <BigButton onClick={() => setConfirmExit(false)} color="#22C3A6" className="text-xl">つづける</BigButton>
              <BigButton onClick={exit} color="#B7BCCD" className="text-xl">おわる</BigButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function CameraIntro({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#2C3B73] p-5 text-center">
      <div className="max-w-sm">
        <div className="mx-auto grid h-24 w-24 place-items-center rounded-[30px] bg-white text-sky">{Icon.camera(56)}</div>
        <h2 className="mt-4 text-[28px] font-black leading-tight">カメラで からだの<br />うごきを みるよ</h2>
        <p className="mt-2 font-bold opacity-90">スマホを たてかけて、すこし はなれて たってね。</p>
        <ul className="mx-auto mt-3 w-fit space-y-1 text-left text-[15px] font-bold opacity-90">
          <li>・えいぞうは この きかいの なかだけで つかうよ</li>
          <li>・どこにも おくらないし、ほぞんも しないよ</li>
          <li>・「きょか」を きかれたら おうちの ひとと おしてね</li>
        </ul>
        <BigButton onClick={onStart} color="#FF5E4D" className="mt-6 w-full text-2xl">カメラを つける</BigButton>
      </div>
    </div>
  )
}

const ERR: Record<CamError, { t: string; d: string }> = {
  insecure: { t: 'カメラが つかえない ページです', d: 'おうちの方へ：カメラは HTTPS か localhost で開いたページでのみ使えます。HTTPS のURLで開き直してください。' },
  unsupported: { t: 'この ブラウザでは カメラが つかえないよ', d: 'おうちの方へ：Safari / Chrome の最新版でお試しください。アプリ内ブラウザ（LINEなど）では使えないことがあります。' },
  denied: { t: 'カメラの きょかが ないみたい', d: 'おうちの方へ：ブラウザのアドレスバー横の設定、または端末の「設定 > ブラウザ > カメラ」で許可してから、もう一度お試しください。' },
  notfound: { t: 'カメラが みつからないよ', d: 'おうちの方へ：カメラ付きの端末か、カメラが接続されているかご確認ください。' },
  busy: { t: 'カメラが ほかで つかわれているよ', d: 'おうちの方へ：ビデオ通話など、カメラを使っている他のアプリを閉じてください。' },
  model: { t: 'AIの よみこみに しっぱいしたよ', d: 'おうちの方へ：初回はモデル（約5MB）のダウンロードにインターネット接続が必要です。電波の良い場所でもう一度お試しください。' },
  unknown: { t: 'うまく はじめられなかったよ', d: 'おうちの方へ：ページを再読み込みして、もう一度お試しください。' },
}

export function CameraError({ kind, onRetry, onBack }: { kind: CamError; onRetry: () => void; onBack: () => void }) {
  const e = ERR[kind]
  return (
    <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#2C3B73] p-5 text-center">
      <div className="max-w-sm">
        <Mascot mood="encourage" size={100} />
        <h2 className="mt-3 text-2xl font-black">{e.t}</h2>
        <p className="mt-2 rounded-2xl bg-white/10 p-3 text-left text-[15px] font-bold leading-relaxed">{e.d}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <BigButton onClick={onRetry} color="#FF5E4D" className="text-xl">もういちど</BigButton>
          <BigButton onClick={onBack} color="#6B7699" className="text-xl">もどる</BigButton>
        </div>
      </div>
    </div>
  )
}
