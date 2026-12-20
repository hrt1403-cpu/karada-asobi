import { Impact } from '../lib/impact'
// あわ わり — 60-second bubble popping. Iridescent 3D bubbles float up; touch them to pop (no swing
// needed — easy for the smallest players). Colour missions teach colour words ("Pop the BLUE bubbles!",
// ×3 points). Gold bubble 50, big bubble bursts into little ones, rainbow bubble = bubble-storm FEVER (×2).
import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import type { Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import { COLORS, type Word } from '../data/words'
import { drawFloaters, drawParticles, fitCanvas, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { MINI_INFO, saveMini, type MiniResult } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak, stopSpeech } from '../lib/speech'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { makeBubble } from '../three/props'
import { Stage3D } from '../three/stage'

const DURATION = 60
const FEVER_MS = 5000
const MISSION_MS = 9000
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const BUBBLE_COLORS = COLORS.filter(c => ['red', 'blue', 'yellow', 'green', 'pink', 'purple'].includes(c.id))
const hex = (c: string) => parseInt(c.slice(1), 16)
type Kind = 'normal' | 'small' | 'gold' | 'big' | 'rainbow'

interface Bubble {
  kind: Kind; color: Word | null; obj: THREE.Group; x: number; y: number; vy: number; r: number
  phase: number; wob: number; born: number; state: 'up' | 'pop'; popAt: number; vx: number
}

export function BubbleGame({ mode,duo=false }: { mode: Mode;duo?:boolean }) {
  const { save, update, go } = useStore()
  const s = save.settings
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ score: 0, left: DURATION, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true, fever: false, banner: '', count: 0, mission: null as null | { w: Word; lang: Lang } })
  const S = useRef({
    phase: 'wait' as 'wait' | 'count' | 'play' | 'end' | 'done', countAt: 0, startAt: 0, nextSpawn: 0, feverUntil: 0, lastSec: DURATION, handSeen: 0,
    mission: null as null | { w: Word; lang: Lang; until: number }, nextMission: 0,
    cursors: new HandTracker(), frame: null as Frame | null, stage: null as Stage3D | null,
    bubbles: [] as Bubble[], parts: [] as Particle[], floats: [] as Floater[], rings: [] as { x: number; y: number; r: number; t: number; c: string }[],
    team:[0,0], score: 0, popped: 0, spawned: 0, learned: [] as { word: Word; lang: Lang }[], lastSay: 0, combo: 0, comboAt: 0,
  })
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current // browser-test harness only
  const say = useCallback((text: string, l: Lang) => speak(text, { lang: l, volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: l === 'en' ? s.enVoice : s.jaVoice }), [s])
  const langOf = (): Lang => (mode === 'mix' ? (Math.random() < 0.5 ? 'en' : 'ja') : mode)

  const impact = useRef(new Impact('prism'))
  const cam = useCameraPose(s.facing, f => { S.current.frame = f; S.current.cursors.update(f.hands, f.now) }, s.view !== 'camera' ? 96 : 0,false,duo)

  const finish = useCallback(() => {
    const st = S.current
    if (st.phase === 'done') return
    st.phase = 'done'
    stopSpeech()
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'bubble', st.score, 0)
      result = { team:duo?[...st.team]:undefined, game: 'bubble', mode, score: st.score, correct: st.popped, misses: 0, total: st.spawned, learned: st.learned, newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: st.score >= 900 ? 3 : st.score >= 450 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update])

  const spawn = useCallback((now: number, cw: number, ch: number, kind: Kind, x?: number, y?: number, color?: Word) => {
    const st = S.current
    if (!st.stage) return
    const base = Math.max(30, Math.min(52, cw * 0.1))
    const r = kind === 'big' ? base * 1.75 : kind === 'small' ? base * 0.6 : base * rnd(0.85, 1.15)
    let w: Word | null = null, tint = 0xffffff
    if (kind === 'normal' || kind === 'small') {
      // during a mission, the mission colour shows up more often
      w = color ?? (st.mission && Math.random() < 0.45 ? st.mission.w : pick(BUBBLE_COLORS))
      tint = hex(w.color!)
    }
    if (kind === 'gold') tint = 0xffc83a
    if (kind === 'big') tint = 0x9fd8ff
    const obj = makeBubble(tint, kind === 'rainbow')
    st.stage.layer.add(obj)
    st.bubbles.push({
      kind, color: w, obj, x: x ?? rnd(0.1, 0.9) * cw, y: y ?? ch + r, vy: -(kind === 'small' ? rnd(90, 160) : rnd(55, 95)) * (1 + Math.min(1, (now - st.startAt) / 60000) * 0.4),
      r, phase: rnd(0, 6), wob: rnd(12, 30), born: now, state: 'up', popAt: 0, vx: 0,
    })
    st.spawned++
  }, [])

  const pop = useCallback((player:number,b: Bubble, now: number, cw: number, ch: number) => {
    const st = S.current
    b.state = 'pop'; b.popAt = now
    const fever = now < st.feverUntil
    const missionHit = !!(st.mission && b.color && b.color.id === st.mission.w.id && now < st.mission.until)
    const basePts = b.kind === 'gold' ? 50 : b.kind === 'rainbow' ? 100 : b.kind === 'big' ? 20 : b.kind === 'small' ? 5 : 10
    st.combo = now - st.comboAt < 900 ? st.combo + 1 : 1; st.comboAt = now
    const pts = basePts * (missionHit ? 3 : 1) * (fever ? 2 : 1) + (st.combo >= 5 ? 5 : 0)
    st.team[player]+=pts
    impact.current.hit(b.x,b.y); st.score += pts; st.popped++
    const col = b.kind === 'gold' ? '#FFD23C' : b.kind === 'rainbow' ? `hsl(${(now / 4) % 360},90%,60%)` : b.color?.color ?? '#9fd8ff'
    st.rings.push({ x: b.x, y: b.y, r: b.r, t: now, c: col })
    for (let i = 0; i < 14; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(120, 360); st.parts.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: 0, max: rnd(0.3, 0.6), color: i % 3 ? '#ffffff' : col, size: rnd(3, 6), star: false }) }
    st.floats.push({ x: b.x, y: b.y - b.r * 0.6, text: `+${pts}`, born: now, color: missionHit ? '#EF4444' : b.kind === 'gold' ? '#FFB300' : '#24325F', size: missionHit || b.kind !== 'normal' ? 32 : 26 })
    sfx.pop()
    if (b.kind === 'gold') { sfx.bigslice(); setUi(u => ({ ...u, score: st.score, mood: 'happy', bubble: 'きんいろ！ +50！', bounce: u.bounce + 1 })) }
    if (b.kind === 'big') { // bursts into little bubbles
      for (let k = 0; k < 6; k++) spawn(now, cw, ch, 'small', b.x + rnd(-b.r, b.r) * 0.6, b.y + rnd(-b.r, b.r) * 0.6)
      st.floats.push({ x: b.x, y: b.y - b.r * 1.4, text: 'ポポポン！', born: now + 60, color: '#3D8BFF', size: 26 })
    }
    if (b.kind === 'rainbow') {
      st.feverUntil = now + FEVER_MS
      sfx.fanfare()
      const l = langOf()
      setUi(u => ({ ...u, score: st.score, fever: true, banner: 'あわの あらし！ ×2', mood: 'wow', bubble: l === 'en' ? 'Bubble storm!' : 'あわの あらしだ！', bounce: u.bounce + 1 }))
      setTimeout(() => setUi(u => ({ ...u, banner: '' })), 1400)
    }
    // say the colour sometimes (learning), always for the mission colour's first pops
    if (b.color && (missionHit || now - st.lastSay > 2500)) {
      const l = missionHit ? st.mission!.lang : langOf()
      if (now - st.lastSay > 900) { st.lastSay = now; void say(l === 'en' ? b.color.en : b.color.jaSay, l) }
      if (!st.learned.some(x => x.word.id === b.color!.id && x.lang === l)) st.learned.push({ word: b.color, lang: l })
    }
    setUi(u => (u.score === st.score ? u : { ...u, score: st.score }))
  }, [say, spawn]) // eslint-disable-line react-hooks/exhaustive-deps

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    st.phase = 'count'; st.countAt = performance.now()
    setUi(u => ({ ...u, waiting: false, count: 3, bubble: mode === 'ja' ? 'あわを ぜんぶ わっちゃおう！' : 'Pop all the bubbles!' }))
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
      const stage = st.stage
      if (stage) stage.resize(cw, ch)

      if (st.phase === 'wait') { st.handSeen = hands.length ? st.handSeen + dt : 0; if (st.handSeen > 0.8) begin() }
      if (st.phase === 'count') {
        const k = 3 - Math.floor((now - st.countAt) / 800)
        if (k <= 0) { st.phase = 'play'; st.startAt = now; st.nextSpawn = now; st.nextMission = now + 7000; sfx.success(); setUi(u => ({ ...u, count: 0, banner: 'スタート！' })); setTimeout(() => setUi(u => ({ ...u, banner: '' })), 900) }
        else setUi(u => { if (u.count !== k) { sfx.tick(); return { ...u, count: k } } return u })
      }
      const fever = now < st.feverUntil
      if (st.phase === 'play') {
        const elapsed = (now - st.startAt) / 1000, left = DURATION - elapsed
        const sec = Math.ceil(left)
        if (sec !== st.lastSec) { st.lastSec = sec; if (sec <= 5 && sec > 0) sfx.tick(); setUi(u => ({ ...u, left, fever, mission: st.mission && now < st.mission.until ? { w: st.mission.w, lang: st.mission.lang } : null })) }
        // colour mission: "Pop the BLUE bubbles!"
        if (now >= st.nextMission && !fever) {
          const w = pick(BUBBLE_COLORS), l = langOf()
          st.mission = { w, lang: l, until: now + MISSION_MS }; st.nextMission = now + MISSION_MS + 6000
          if (!st.learned.some(x => x.word.id === w.id && x.lang === l)) st.learned.push({ word: w, lang: l })
          sfx.sticker()
          setUi(u => ({ ...u, mission: { w, lang: l }, mood: 'wow', bubble: l === 'en' ? `Pop the ${w.en} bubbles! ×3` : `「${w.ja}」の あわを わって！ ×3`, bounce: u.bounce + 1 }))
          st.lastSay = now; void say(l === 'en' ? `Pop the ${w.en} bubbles!` : `${w.jaSay}の 泡を 割って！`, l)
        }
        if (left <= 0) {
          st.phase = 'end'
          setUi(u => ({ ...u, left: 0, fever: false, mission: null, banner: 'そこまで！', mood: 'cheer', bubble: mode === 'ja' ? 'おしまい！ いっぱい わったね！' : 'Time up! So many bubbles!' }))
          sfx.fanfare()
          setTimeout(finish, 2000)
        } else if (now >= st.nextSpawn) {
          const level = Math.min(1, elapsed / DURATION)
          const x = Math.random()
          const specials = st.bubbles.some(b => b.state === 'up' && (b.kind === 'gold' || b.kind === 'rainbow'))
          const forced = import.meta.env.DEV ? (window as unknown as { __forceNext?: Kind }).__forceNext : undefined
          if (forced) { (window as unknown as { __forceNext?: Kind }).__forceNext = undefined; spawn(now, cw, ch, forced) }
          else if (fever) { for (let k = 0; k < 3; k++) spawn(now, cw, ch, 'small'); spawn(now, cw, ch, 'normal') }
          else if (!specials && level > 0.2 && x < 0.035) spawn(now, cw, ch, 'rainbow')
          else if (!specials && x < 0.1) spawn(now, cw, ch, 'gold')
          else if (x < 0.18) spawn(now, cw, ch, 'big')
          else { spawn(now, cw, ch, 'normal'); if (level > 0.4 && Math.random() < 0.4) spawn(now, cw, ch, 'normal') }
          st.nextSpawn = now + (fever ? 260 : (0.95 - level * 0.45) * 1000 * rnd(0.8, 1.2))
        }
        if (st.mission && now >= st.mission.until) { st.mission = null; setUi(u => ({ ...u, mission: null })) }
      }

      // bubbles: float up with a gentle wobble; a hand touching one pops it
      for (const b of st.bubbles) {
        if (b.state === 'up') {
          b.y += b.vy * dt
          const wob = Math.sin((now - b.born) / 1000 * 1.6 + b.phase) * b.wob
          const x = b.x + wob
          if (b.y < -b.r * 1.2) { b.state = 'pop'; b.popAt = now - 1000; continue } // floated away (no penalty)
          if (stage) {
            b.obj.position.copy(stage.toPlay(x, b.y)).setZ(0)
            const sq = 1 + Math.sin((now - b.born) / 180 + b.phase) * 0.04
            b.obj.scale.set(b.r * sq, b.r / sq, b.r)
            b.obj.rotation.y += dt * 0.6
            if (b.kind === 'rainbow') { const m = b.obj.userData.mat as THREE.MeshPhysicalMaterial; m.color.setHSL((now / 900) % 1, 0.9, 0.6); m.emissive.setHSL((now / 900) % 1, 0.9, 0.4) }
          }
          if ((st.phase === 'play' || st.phase === 'end') && b.y < ch - b.r * .3) {
            const hit=hands.find(h=>!h.lost && Math.hypot(h.x-x,h.y-b.y)<b.r*1.05+10)
            if(hit){ b.x=x; pop(hit.id.startsWith('2')?1:0,b,now,cw,ch) }
          }
          // mission colour sparkles
          if (st.mission && b.color?.id === st.mission.w.id && now < st.mission.until) {
            g.strokeStyle = `rgba(255,255,255,${0.55 + 0.35 * Math.sin(now / 120)})`; g.lineWidth = 4
            g.beginPath(); g.arc(x, b.y, b.r * 1.18, 0, Math.PI * 2); g.stroke()
          }
          if (b.kind === 'gold' || b.kind === 'rainbow') {
            g.fillStyle = b.kind === 'gold' ? '#FFE14D' : '#fff'
            for (let k = 0; k < 3; k++) { const a = now / 400 + k * 2.1; g.beginPath(); g.arc(x + Math.cos(a) * b.r * 1.25, b.y + Math.sin(a) * b.r * 1.25, 3.5, 0, Math.PI * 2); g.fill() }
          }
        }
      }
      for (const b of st.bubbles) if (b.state === 'pop') b.obj.removeFromParent()
      st.bubbles = st.bubbles.filter(b => b.state === 'up')
      if (stage) stage.render()

      // pop rings
      st.rings = st.rings.filter(r => now - r.t < 350)
      for (const r of st.rings) {
        const e = (now - r.t) / 350
        g.strokeStyle = r.c; g.globalAlpha = 1 - e; g.lineWidth = 6 * (1 - e) + 1
        g.beginPath(); g.arc(r.x, r.y, r.r * (1 + e * 0.6), 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1
      }
      if (fever) {
        const a = 0.25 + 0.15 * Math.sin(now / 120)
        const gr = g.createLinearGradient(0, 0, cw, ch)
        gr.addColorStop(0, `rgba(255,77,109,${a})`); gr.addColorStop(0.5, `rgba(255,225,77,${a})`); gr.addColorStop(1, `rgba(61,139,255,${a})`)
        g.strokeStyle = gr; g.lineWidth = 18; g.strokeRect(0, 0, cw, ch)
      }
      if (st.phase === 'play' && !fever && ui.fever) setUi(u => ({ ...u, fever: false }))
      // hands: bubble wands
      for (const h of hands) {
        g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5
        g.beginPath(); g.arc(h.x, h.y, 16, 0, Math.PI * 2); g.stroke()
        g.strokeStyle = h.id.startsWith('2')?'#00dfff':'#FF8FB8'; g.lineWidth = 6; g.lineCap = 'round'
        g.beginPath(); g.moveTo(h.x, h.y + 16); g.lineTo(h.x, h.y + 46); g.stroke()
        g.fillStyle = 'rgba(160,220,255,.25)'; g.beginPath(); g.arc(h.x, h.y, 14, 0, Math.PI * 2); g.fill()
      }
      impact.current.draw(g,now)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, finish, pop, spawn, say, ui.fever]) // eslint-disable-line react-hooks/exhaustive-deps

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    const st = S.current
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'meadow' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      stage.precompile([...BUBBLE_COLORS.map(w => makeBubble(hex(w.color!))), makeBubble(0xffc83a), makeBubble(0x9fd8ff), makeBubble(0xffffff, true)])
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
    <MiniShell title={duo?MINI_INFO.bubble.title+'・ふたり':MINI_INFO.bubble.title} done={0} total={0} score={ui.score} timer={{ left: ui.left, total: DURATION, fever: ui.fever }} hideListen
      prompt={null} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => {}} onExit={exit} onBegin={begin}>
      {duo && !ui.waiting && <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-evenly text-lg font-black text-white">
        {S.current.team.map((pts,i)=><span key={i} className="rounded-full bg-indigo-950/90 px-4 py-1">{i?'🩵':'🩷'} {pts}</span>)}
      </div>}
      {ui.count > 0 && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-[120px] font-black text-white" style={{ textShadow: '0 6px 0 rgba(36,50,95,.5)' }}>{ui.count}</div>
        </div>
      )}
      {ui.mission && !ui.banner && (
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-center gap-2 rounded-[22px] bg-white/95 px-3 py-2 text-ink shadow-pop">
          <span className="h-9 w-9 shrink-0 rounded-full border-[3px] border-ink" style={{ background: ui.mission.w.color }} />
          <span className="jp text-[clamp(20px,6vw,30px)] font-black">{ui.mission.lang === 'en' ? `Pop ${ui.mission.w.en.toUpperCase()}! ×3` : `「${ui.mission.w.ja}」を わって！ ×3`}</span>
        </div>
      )}
      {ui.banner && (
        <div className="pointer-events-none absolute inset-x-0 top-[28%] grid place-items-center">
          <div className="rounded-[26px] px-6 py-3 text-[clamp(30px,9vw,50px)] font-black text-white shadow-pop"
            style={{ background: ui.banner.startsWith('あわの') ? 'linear-gradient(90deg,#ff4d6d,#ff9f1c,#3ddc84,#3d8bff,#9b5cff)' : '#3D8BFF' }}>{ui.banner}</div>
        </div>
      )}
      {!ui.waiting && ui.left <= 5 && ui.left > 0 && (
        <div className="pointer-events-none absolute right-4 top-16 text-[56px] font-black text-white" style={{ textShadow: '0 4px 0 rgba(255,94,77,.8)' }}>{Math.ceil(ui.left)}</div>
      )}
    </MiniShell>
  )
}
