import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import { PRAISE_EN, PRAISE_JA, type Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { COLORS, NUMBERS, SHAPES, touchPrompt, wordLabel, type Word } from '../data/words'
import { MOLE_SVG, svgImage } from '../lib/art'
import { burst, drawFloaters, drawParticles, easeOutBack, fitCanvas, HandCursors, pill, type Floater, type Particle } from '../lib/fx'
import { langFor, MINI_INFO, pickOther, saveMini, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { Avatar } from '../lib/avatar'

const ROUNDS = 12
const HINT_AFTER = 7000
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

interface Round { target: Word; others: Word[]; lang: Lang }
interface Mole { w: Word; x: number; y: number; r: number; born: number; state: 'up' | 'hit' | 'miss' | 'down'; st: number; dwell: number; target: boolean }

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
  const [ui, setUi] = useState({ round: 0, score: 0, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true })
  const [prompt, setPrompt] = useState<{ show: string; lang: Lang; word: Word; key: number } | null>(null)
  const S = useRef({
    i: -1, phase: 'wait' as 'wait' | 'play' | 'between' | 'done', moles: [] as Mole[], parts: [] as Particle[], floats: [] as Floater[],
    cursors: new HandCursors(), avatar: new Avatar(), frame: null as Frame | null, startAt: 0, hinted: false, handSeen: 0,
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
    st.moles = words.map((w, k) => ({ w, x: pts[k].x, y: pts[k].y, r: rad, born: now + k * 140, state: 'up', st: now, dwell: 0, target: w.id === r.target.id }))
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
      for (const o of st.moles) if (o !== m && o.state === 'up') { o.state = 'down'; o.st = now + 250 }
      const fast = now - st.startAt < 3000
      st.combo++
      const pts = 10 + (fast ? 5 : 0) + (st.combo >= 3 ? 5 : 0)
      st.score += pts; st.correct++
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
    const mole = svgImage(MOLE_SVG)
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const c = canvasRef.current
      if (!c) return
      const { g } = fitCanvas(c)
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
          const inside = hands.some(h => Math.hypot(h.x - m.x, h.y - m.y) < m.r * 1.08)
          m.dwell = inside ? m.dwell + dt : Math.max(0, m.dwell - dt * 2)
          if (m.dwell >= 0.12) { hit(m, now); break }
        }
      }

      const gameView = s.view !== 'camera'
      if (gameView) { st.avatar.update(st.frame?.pts ?? null, now); st.avatar.drawBody(g) }
      // draw moles
      for (const m of st.moles) {
        const t = now - m.born
        if (t < 0) continue
        let dy = (1 - easeOutBack(Math.min(1, t / 300))) * m.r * 2.6
        let alpha = 1, scale = 1, shake = 0
        if (m.state === 'down') dy = Math.min(1, Math.max(0, (now - m.st) / 260)) * m.r * 2.8
        if (m.state === 'miss') { const e = (now - m.st) / 1000; shake = Math.sin(e * 40) * 6 * Math.max(0, 1 - e); if (e > 0.9) { m.state = 'down'; m.st = now } }
        if (m.state === 'hit') { const e = Math.min(1, (now - m.st) / 450); scale = 1 + e * 0.5; alpha = 1 - e }
        const x = m.x + shake, y = m.y + dy, r = m.r
        const holeY = m.y + r * 1.55
        // hole
        g.fillStyle = 'rgba(40,24,14,.9)'
        g.beginPath(); g.ellipse(m.x, holeY, r * 0.95, r * 0.3, 0, 0, Math.PI * 2); g.fill()
        g.save()
        g.beginPath(); g.rect(m.x - r * 2, 0, r * 4, holeY); g.clip()
        // mole + stick
        if (mole.complete) g.drawImage(mole, x - r * 0.8, y + r * 0.45, r * 1.6, r * 1.6)
        g.fillStyle = '#8A5A3C'; g.fillRect(x - 3, y + r * 0.6, 6, r * 0.5)
        // sign
        g.globalAlpha = alpha
        g.translate(x, y); g.scale(scale, scale)
        const isTarget = m.target && st.phase === 'play'
        if (isTarget && st.hinted) {
          g.strokeStyle = '#FFE14D'; g.lineWidth = 7 + Math.sin(now / 120) * 3
          g.beginPath(); g.arc(0, 0, r + 9, 0, Math.PI * 2); g.stroke()
        }
        g.fillStyle = '#fff'; g.strokeStyle = '#24325F'; g.lineWidth = 4
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke()
        const w = m.w
        if (w.cat === 'color') {
          g.fillStyle = w.color!; g.beginPath(); g.arc(0, 0, r * 0.78, 0, Math.PI * 2); g.fill()
          g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-r * 0.28, -r * 0.3, r * 0.18, r * 0.11, -0.6, 0, Math.PI * 2); g.fill()
        } else if (w.cat === 'number') {
          g.fillStyle = '#24325F'; g.font = `900 ${r * 1.05}px "M PLUS Rounded 1c", system-ui, sans-serif`
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(w.n), 0, -r * 0.1)
          for (let k = 0; k < w.n!; k++) { g.fillStyle = '#FF8A3D'; g.beginPath(); g.arc((k - (w.n! - 1) / 2) * r * 0.2, r * 0.58, r * 0.07, 0, Math.PI * 2); g.fill() }
        } else {
          const im = svgImage(w.svg!)
          if (im.complete) g.drawImage(im, -r * 0.72, -r * 0.72, r * 1.44, r * 1.44)
        }
        if (m.dwell > 0 && m.state === 'up') {
          g.strokeStyle = '#22C3A6'; g.lineWidth = 6
          g.beginPath(); g.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, m.dwell / 0.12)); g.stroke()
        }
        g.restore()
        g.globalAlpha = 1
        // label after a wrong touch, or on the correct one
        if ((m.state === 'miss' || m.state === 'hit') && st.i >= 0) {
          const lang = plan[st.i].lang
          const txt = wordLabel(w, lang)
          pill(g, txt, m.x, m.y - r - 27, Math.max(18, r * 0.5), m.state === 'hit' ? '#FFC93C' : '#fff', '#24325F')
        }
        // front rim of the hole
        g.strokeStyle = '#7A5236'; g.lineWidth = 5
        g.beginPath(); g.ellipse(m.x, holeY, r * 0.95, r * 0.3, 0, 0.1, Math.PI - 0.1); g.stroke()
      }
      st.moles = st.moles.filter(m => !(m.state === 'down' && now - m.st > 400))

      if (gameView) st.avatar.drawHands(g)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, hit, plan, say])

  useEffect(() => () => stopSpeech(), [])

  const exit = () => { stopSpeech(); go({ name: 'minis' }) }
  return (
    <MiniShell title={MINI_INFO.mole.title} done={ui.round + (S.current.phase === 'between' ? 1 : 0)} total={ROUNDS} score={ui.score}
      prompt={ui.waiting ? null : prompt} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} scene="garden" gameView={s.view !== 'camera'}
      onListen={() => { const r = plan[S.current.i]; if (r) void say(touchPrompt(r.target, r.lang).say, r.lang) }}
      onExit={exit} onBegin={begin} />
  )
}
