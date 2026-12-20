import { Impact } from '../lib/impact'
// リズム スター — catch glowing stars on the beat of an original song. Stars fly in from the back of the
// stage to spots around the child and arrive exactly on the beat; a shrinking ring shows the timing.
// PERFECT / GREAT / GOOD / MISS, combo multiplier, doubles (both hands) in the chorus.
import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useStore } from '../App'
import { MiniShell } from '../components/MiniShell'
import type { Mood } from '../components/Mascot'
import type { Mode } from '../data/stages'
import { burst, drawFloaters, drawParticles, fitCanvas, type Floater, type Particle } from '../lib/fx'
import { HandTracker } from '../lib/handTrack'
import { MINI_INFO, saveMini, type MiniResult } from '../lib/mini'
import type { Playable } from '../lib/music'
import { chartFor, makeSong, SONGS } from '../lib/songs'
import { audioOut } from '../lib/sfx'
import { useCameraPose, type Frame } from '../lib/useCameraPose'
import { makeNote } from '../three/props'
import { Stage3D } from '../three/stage'

const APPROACH = 1.5 // seconds a star is visible before its beat
const Z0 = -2600
const WIN = { perfect: 0.12, great: 0.22, good: 0.32 } // generous windows for young children
const POINTS = { perfect: 30, great: 20, good: 10 }
const LANE_COLORS = [0xff4d6d, 0x3d8bff, 0xffb020, 0x22c55e, 0x9b5cff, 0xff8fd8]
const css = (c: number) => '#' + c.toString(16).padStart(6, '0')
type Judge = 'perfect' | 'great' | 'good' | 'miss'
const JUDGE_STYLE: Record<Judge, { text: string; color: string }> = {
  perfect: { text: 'PERFECT!', color: '#FFB300' }, great: { text: 'GREAT!', color: '#22C55E' }, good: { text: 'GOOD', color: '#3D8BFF' }, miss: { text: 'MISS', color: '#9AA3B5' },
}

interface N {
  t: number; lane: number; double?: boolean; state: 'wait' | 'fly' | 'hit' | 'miss'
  obj: THREE.Group | null; target: { x: number; y: number }; from: { x: number; y: number }; doneAt: number
}

export function RhythmGame({ mode, song: songId }: { mode: Mode; song: string }) {
  const def = SONGS.find(x => x.id === songId) ?? SONGS[0]
  const { save, update, go } = useStore()
  const s = save.settings
  const en = mode !== 'ja'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const glRef = useRef<HTMLCanvasElement>(null)
  const [ui, setUi] = useState({ score: 0, left: 1, total: 1, mood: 'idle' as Mood, bubble: '', bounce: 0, waiting: true, combo: 0 })
  const S = useRef({
    phase: 'wait' as 'wait' | 'play' | 'end' | 'done', song: null as Playable | null, perfStart: 0, handSeen: 0,
    notes: chartFor(def).map(n => ({ ...n, state: 'wait', obj: null, target: { x: 0, y: 0 }, from: { x: 0, y: 0 }, doneAt: 0 })) as N[],
    cursors: new HandTracker(), frame: null as Frame | null, stage: null as Stage3D | null, r: 40,
    score: 0, combo: 0, maxCombo: 0, counts: { perfect: 0, great: 0, good: 0, miss: 0 }, parts: [] as Particle[], floats: [] as Floater[], lastSec: -1,
  })
  if (import.meta.env.DEV) (window as unknown as { __mini: unknown }).__mini = S.current // browser-test harness only

  const impact = useRef(new Impact('beam'))
  const cam = useCameraPose(s.facing, f => { S.current.frame = f; S.current.cursors.update(f.hands, f.now) }, s.view !== 'camera' ? 96 : 0)

  /** song clock (seconds); falls back to the page clock if audio is unavailable */
  const clock = () => { const st = S.current; return st.song ? st.song.now() : (performance.now() - st.perfStart) / 1000 }
  const BEAT = 60 / def.bpm
  const songLen = () => (S.current.song?.length ?? 64)

  const finish = useCallback(() => {
    const st = S.current
    if (st.phase === 'done') return
    st.phase = 'done'
    st.song?.stop()
    const hits = st.counts.perfect + st.counts.great + st.counts.good
    const acc = hits / Math.max(1, st.notes.length)
    let result!: MiniResult
    update(d => {
      const r = saveMini(d, 'rhythm', st.score, st.counts.miss)
      // best score per song
      const key = `rhythm-${def.id}`, prev = d.miniBest?.[key] ?? 0
      r.next.miniBest = { ...(r.next.miniBest ?? {}), [key]: Math.max(prev, st.score) }
      r.best = Math.max(prev, st.score); r.newRecord = st.score > prev && prev > 0
      result = { game: 'rhythm', song: def.id, mode, score: st.score, correct: hits, misses: st.counts.miss, total: st.notes.length, learned: [], newStickers: r.earned, best: r.best, newRecord: r.newRecord, stars: acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1 }
      return r.next
    })
    setTimeout(() => go({ name: 'miniResult', result }), 300)
  }, [go, mode, update, def])

  const begin = useCallback(() => {
    const st = S.current
    if (st.phase !== 'wait') return
    st.phase = 'play'
    const a = audioOut()
    if (a) { st.song = makeSong(def, a.ctx, a.out); st.song.play(0.3) } else st.perfStart = performance.now() + 300
    setUi(u => ({ ...u, waiting: false, bubble: en ? 'Catch the stars on the beat!' : 'リズムに あわせて ほしを キャッチ！' }))
  }, [en])

  /** catch spots around the child (their left/right — the screen is a mirror) */
  const laneSpot = (lane: number, cw: number, ch: number, r: number) => {
    const b = S.current.frame?.body ?? { cx: cw / 2, cy: ch * 0.55, S: cw * 0.24, noseY: ch * 0.4 }
    const mx = s.facing === 'user' ? 1 : -1, S0 = b.S
    const p = [[-1.25 * mx, -1.2], [1.25 * mx, -1.2], [-1.55 * mx, 0.2], [1.55 * mx, 0.2], [0, -1.95], [0, 0.55]][lane]
    const x = b.cx + p[0] * S0, y = b.cy + p[1] * S0
    return { x: Math.min(cw - r - 14, Math.max(r + 14, x)), y: Math.min(ch - r - 14, Math.max(110 + r, y)) }
  }

  const judgeNote = (n: N, j: Judge, now: number) => {
    const st = S.current
    n.state = j === 'miss' ? 'miss' : 'hit'; n.doneAt = now
    st.counts[j]++
    const style = JUDGE_STYLE[j]
    if (j === 'miss') {
      st.combo = 0
      st.floats.push({ x: n.target.x, y: n.target.y - st.r, text: style.text, born: now, color: style.color, size: 24 })
    } else {
      st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo)
      const pts = Math.round(POINTS[j] * (1 + Math.min(st.combo, 20) / 20))
      impact.current.hit(n.target.x,n.target.y); st.score += pts
      st.floats.push({ x: n.target.x, y: n.target.y - st.r * 1.2, text: style.text, born: now, color: style.color, size: j === 'perfect' ? 34 : 28 })
      burst(st.parts, n.target.x, n.target.y, [css(LANE_COLORS[n.lane]), '#ffffff', '#FFE14D'], j === 'perfect' ? 30 : 18, j === 'perfect' ? 480 : 360)
    }
    if (st.combo > 0 && st.combo % 10 === 0) setUi(u => ({ ...u, mood: 'happy', bubble: en ? `${st.combo} combo! Keep going!` : `${st.combo} コンボ！ その ちょうし！`, bounce: u.bounce + 1 }))
  }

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
      st.r = Math.max(28, Math.min(50, (st.frame?.body?.S ?? cw * 0.24) * 0.36))
      if (st.phase === 'wait') { st.handSeen = hands.length ? st.handSeen + dt : 0; if (st.handSeen > 0.8) begin() }

      const time = st.phase === 'wait' ? -99 : clock()
      // beat pulse around the screen
      if (time > 0) {
        const ph = (time / BEAT) % 1, bar = Math.floor(time / (4 * BEAT))
        const col = LANE_COLORS[bar % LANE_COLORS.length]
        g.strokeStyle = css(col) + Math.round((1 - ph) * 150).toString(16).padStart(2, '0')
        g.lineWidth = 16; g.strokeRect(0, 0, cw, ch)
      }
      if (st.phase === 'play') {
        const sec = Math.ceil(songLen() - time)
        if (sec !== st.lastSec) { st.lastSec = sec; setUi(u => ({ ...u, left: Math.max(0, songLen() - time), total: songLen(), score: st.score, combo: st.combo })) }
        if (time > songLen() + 0.4) { st.phase = 'end'; setUi(u => ({ ...u, mood: 'cheer', bubble: en ? 'What a show!' : 'さいこうの ステージ！' })); setTimeout(finish, 1600) }
      }

      for (const n of st.notes) {
        const dtN = time - n.t // <0 before the beat
        if (n.state === 'wait' && dtN >= -APPROACH && st.phase === 'play') {
          n.state = 'fly'
          n.target = laneSpot(n.lane, cw, ch, st.r)
          n.from = { x: cw / 2 + (n.target.x - cw / 2) * 0.25, y: ch * 0.42 + (n.target.y - ch * 0.42) * 0.25 }
          if (stage) { n.obj = makeNote(LANE_COLORS[n.lane]); stage.layer.add(n.obj) }
        }
        if (n.state === 'fly') {
          const p = Math.min(1, 1 + dtN / APPROACH)
          if (n.obj && stage) {
            const z = Z0 * (1 - p)
            const sx = n.from.x + (n.target.x - n.from.x) * p, sy = n.from.y + (n.target.y - n.from.y) * p
            n.obj.position.copy(stage.toPlayAt(sx, sy, z)); n.obj.scale.setScalar(st.r * 0.95)
            n.obj.rotation.z += dt * 2.5; n.obj.rotation.y = Math.sin(now / 300 + n.lane) * 0.5
          }
          // timing ring (closes exactly on the beat)
          g.strokeStyle = css(LANE_COLORS[n.lane]); g.lineWidth = 5
          g.globalAlpha = 0.35 + 0.6 * p
          g.beginPath(); g.arc(n.target.x, n.target.y, st.r * (1.05 + 1.8 * (1 - p)), 0, Math.PI * 2); g.stroke()
          g.globalAlpha = 1
          if (n.double && p > 0.4) { g.fillStyle = '#fff'; g.font = `900 ${Math.max(13, st.r * 0.36)}px "M PLUS Rounded 1c", system-ui`; g.textAlign = 'center'; g.fillText('W', n.target.x, n.target.y + st.r * 1.6) }
          // catch: a hand on the spot from just before the beat; the later, the lower the grade
          if (dtN >= -0.05 && dtN <= WIN.good) {
            const reach = st.r * 1.35 + st.r * 0.5
            if (hands.some(h => Math.hypot(h.x - n.target.x, h.y - n.target.y) < reach)) {
              const a = Math.abs(dtN)
              judgeNote(n, a <= WIN.perfect ? 'perfect' : a <= WIN.great ? 'great' : 'good', now)
            }
          }
          if (n.state === 'fly' && dtN > WIN.good) judgeNote(n, 'miss', now)
        }
        if ((n.state === 'hit' || n.state === 'miss') && n.obj) {
          const e = (now - n.doneAt) / 1000
          if (n.state === 'hit') { n.obj.scale.setScalar(st.r * 0.95 * (1 + e * 3)); n.obj.rotation.z += dt * 12 } else n.obj.position.y -= dt * 400
          if (e > 0.25) { n.obj.removeFromParent(); n.obj = null }
        }
      }
      if (stage) stage.render()

      // hands: glowing light-sticks
      for (const h of hands) {
        const col = h.id === 'L' ? '255,77,216' : '125,249,255'
        const gr = g.createRadialGradient(h.x, h.y, 2, h.x, h.y, 30)
        gr.addColorStop(0, `rgba(${col},.95)`); gr.addColorStop(1, `rgba(${col},0)`)
        g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, 30, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#fff'; g.beginPath(); g.arc(h.x, h.y, 8, 0, Math.PI * 2); g.fill()
      }
      // combo counter
      if (st.combo >= 3) {
        g.font = '900 44px "M PLUS Rounded 1c", system-ui'; g.textAlign = 'right'; g.textBaseline = 'top'
        g.lineWidth = 6; g.strokeStyle = 'rgba(36,50,95,.7)'; g.strokeText(String(st.combo), cw - 16, 14); g.fillStyle = '#FFE14D'; g.fillText(String(st.combo), cw - 16, 14)
        g.font = '900 16px "M PLUS Rounded 1c", system-ui'; g.fillStyle = '#fff'; g.fillText('COMBO', cw - 16, 60)
        g.textBaseline = 'alphabetic'
      }
      impact.current.draw(g,now)
      drawParticles(g, st.parts, dt)
      drawFloaters(g, st.floats, now)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [cam.phase, begin, finish]) // eslint-disable-line react-hooks/exhaustive-deps

  const phaseRef = useRef(cam.phase)
  phaseRef.current = cam.phase
  useEffect(() => {
    const c = glRef.current
    if (!c) return
    const st = S.current
    try {
      const stage = new Stage3D(c, s.view !== 'camera' ? 'concert' : null)
      stage.resize(c.clientWidth, c.clientHeight)
      stage.precompile(LANE_COLORS.map(col => makeNote(col)))
      st.stage = stage
    } catch { st.stage = null }
    let raf = 0
    const idle = () => {
      raf = requestAnimationFrame(idle)
      if (phaseRef.current === 'ready' || !st.stage) return
      st.stage.resize(c.clientWidth, c.clientHeight); st.stage.render()
    }
    raf = requestAnimationFrame(idle)
    return () => { cancelAnimationFrame(raf); st.stage?.dispose(); st.stage = null; st.song?.stop() }
  }, [s.view])

  const exit = () => { S.current.song?.stop(); go({ name: 'songs', mode }) }
  return (
    <MiniShell title={`${MINI_INFO.rhythm.title}・${def.title}`} done={0} total={0} score={ui.score} timer={{ left: ui.left, total: ui.total }} hideListen
      prompt={null} mood={ui.mood} bubble={ui.bubble} bounce={ui.bounce} canvasRef={canvasRef} cam={cam}
      mirror={s.facing === 'user'} waiting={ui.waiting} glRef={glRef} gameView={s.view !== 'camera'}
      onListen={() => {}} onExit={exit} onBegin={begin} />
  )
}
