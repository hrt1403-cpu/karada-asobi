import { useState, useRef, useEffect } from 'react'
import { useStore } from '../App'
import { MINI_INFO, saveMini } from '../lib/mini'
import type { Mode } from '../data/stages'
import { HandTracker } from '../lib/handTrack'
import { useCameraPose } from '../lib/useCameraPose'
import { TrackingNotice } from '../lib/useTracking'
import { speak, stopSpeech } from '../lib/speech'
import { sfx } from '../lib/sfx'
import { fitCanvas, drawParticles, drawFloaters } from '../lib/fx'
import { Align } from '../components/Align'
import { CameraError, CameraIntro } from '../screens/Game'
import { Icon, Modal, tapFx } from '../components/ui'
import { panorama, parks, type Park } from './scenery'
import { Theatre } from './toys'
import { type Point, type Hand, type Run, clamp, shine, stamp, ring } from './run'
import { Orbit } from './orbit'
import { Garden } from './garden'
import { Ice } from './ice'
import { Canyon } from './canyon'
import { Lagoon } from './lagoon'
import { Harvest } from './harvest'
import './arcade.css'

function makeRun(id: Park, mode: Mode, song?: string): Run {
  switch (id) {
    case 'rhythm':
      return new Orbit(mode, song)
    case 'keeper':
      return new Ice(id, mode)
    case 'slash':
      return new Harvest(id, mode)
    case 'bubble':
      return new Lagoon(id, mode)
    case 'mole':
      return new Garden(id, mode)
    case 'homerun':
      return new Canyon(id, mode)
  }
}
const tool = { keeper: 'glove', rhythm: 'stick', bubble: 'wand', mole: 'hammer', slash: 'blade', homerun: 'bat' }

export function Arcade({ id, mode, duo = false, song }: { id: Park; mode: Mode; duo?: boolean; song?: string }) {
  const { go, save, update } = useStore()
  const settings = save.settings
  const [game] = useState(() => makeRun(id, mode, song))
  const [cover] = useState(() => panorama(id))
  const [tracker] = useState(() => new HandTracker())
  const gl = useRef<HTMLCanvasElement>(null),
    fx = useRef<HTMLCanvasElement>(null)
  const [confirm, setConfirm] = useState(false)
  const [broken, setBroken] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [hud, setHud] = useState({
    score: 0,
    progress: 0,
    counter: game.counter,
    prompt: '',
    team: [0, 0],
    combo: 0,
    fever: false,
  })
  const cam = useCameraPose(
    settings.facing,
    (f) => {
      game.frame = f
      tracker.update(f.hands, f.now)
    },
    0,
    false,
    duo,
  )
  const title = MINI_INFO[id].title + (duo ? '・ふたり' : game instanceof Orbit ? '・' + game.def.title : '')
  const [, , shade, accent, place] = parks[id]
  const begin = () => {
    if (game.phase !== 'wait') return
    game.phase = 'count'
    setWaiting(false)
  }
  const exit = () => {
    game.phase = 'done'
    game.stop()
    stopSpeech()
    go(id === 'rhythm' ? { name: 'songs', mode } : { name: 'minis' })
  }
  useEffect(() => {
    if (cam.phase !== 'ready') return
    const c = fx.current!
    let models: Theatre
    try {
      models = new Theatre(gl.current!)
    } catch {
      setBroken(true)
      return
    }
    if (import.meta.env.DEV) Object.assign(window, { __mini: game })
    const previous = new Map<string, Point>()
    game.say = (text, lang) => {
      void speak(text, {
        lang,
        enabled: settings.voice,
        volume: settings.volume,
        rate: settings.rate,
        voiceURI: lang === 'ja' ? settings.jaVoice : settings.enVoice,
      })
    }
    let raf = 0,
      prev = 0,
      seen = 0,
      count = 2.55,
      number = 0,
      ended = 0,
      sync = 0
    function finish() {
      game.phase = 'done'
      game.stop()
      stopSpeech()
      const result = saveMini(save, id, game.score, game.misses)
      if (game instanceof Orbit) {
        const key = 'rhythm-' + game.def.id,
          best = save.miniBest?.[key] ?? 0
        result.best = Math.max(best, game.score)
        result.newRecord = best > 0 && game.score > best
        result.next.miniBest = { ...result.next.miniBest, [key]: result.best }
      }
      update(() => result.next)
      go({
        name: 'miniResult',
        result: {
          game: id,
          mode,
          song,
          team: duo ? [...game.team] : undefined,
          score: game.score,
          correct: game.hits,
          total: game.total,
          misses: game.misses,
          learned: game.learned,
          newStickers: result.earned,
          best: result.best,
          newRecord: result.newRecord,
          stars: game.stars,
        },
      })
    }
    function loop(now: number) {
      if (game.phase === 'done') return
      raf = requestAnimationFrame(loop)
      const dt = prev ? clamp((now - prev) / 1000, 0, 0.125) : 0
      prev = now
      if (document.hidden) return
      const { g, cw: w, ch: h } = fitCanvas(c)
      if (!w || !h) return
      const unit = Math.min(w, h)
      models.begin(w, h, now)
      const hands: Hand[] = tracker
        .list(now)
        .filter((a) => !a.lost)
        .map((a) => ({ ...a, prev: previous.get(a.id) ?? a }))
      previous.clear()
      for (const hand of hands) previous.set(hand.id, { x: hand.x, y: hand.y })
      if (game.phase === 'wait') {
        seen = hands.length ? seen + dt : 0
        if (seen > 0.55) begin()
      } else if (game.phase === 'count') {
        count -= dt
        if (count <= 0) {
          game.phase = 'play'
          game.start()
          sfx.success()
        } else {
          const n = Math.ceil(count / 0.85)
          if (n !== number) {
            number = n
            sfx.tick()
          }
          shine(g, w * 0.5, h * 0.5, unit * 0.4, shade)
          stamp(g, w * 0.5, h * 0.5, String(n), unit * 0.27)
        }
      } else if (game.phase === 'play') {
        game.time += dt
        if (game.play({ g, w, h, unit, models, hands, dt })) game.end()
      } else {
        ended += dt
        stamp(g, w / 2, h * 0.45, 'やったね！', unit * 0.115, '#fff78a')
        if (ended > 1.4) finish()
      }
      drawParticles(g, game.particles, dt)
      drawFloaters(g, game.floats, now)
      for (const a of hands) {
        const side = a.id.endsWith('L') ? -1 : 1
        const size = unit * (id === 'homerun' ? 0.139 : id === 'bubble' ? 0.051 : 0.076)
        const angle = clamp(a.vx / 1250, -0.9, 0.9)
        const roll = id === 'keeper' ? side * 0.14 : id === 'bubble' ? 0 : angle + side * 0.34
        const key = id === 'bubble' && a.id.startsWith('2') ? 'wand2' : tool[id]
        const y = a.y + (id === 'slash' || id === 'homerun' ? size * 0.23 : 0)
        models.put(key, a.x, y, size, roll, 0, 650)
        if (id === 'slash' || id === 'homerun' || id === 'rhythm') {
          const color = side > 0 ? '#36ffff' : '#ff95df'
          g.strokeStyle = color
          g.lineWidth = 9
          g.lineCap = 'round'
          g.beginPath()
          g.moveTo(a.prev.x, a.prev.y)
          g.lineTo(a.x, a.y)
          g.stroke()
          ring(g, a.x, a.y, 11, color, 3)
        }
      }
      models.end()
      if (now >= sync) {
        const counter = game.counter,
          progress = Math.floor(game.progress * 100),
          fever = game.fever > 0 && game.fever > game.time
        sync = now + 83
        setHud((old) =>
          old.score === game.score &&
          old.counter === counter &&
          old.progress === progress &&
          old.prompt === game.prompt &&
          old.fever === fever &&
          old.combo === game.combo
            ? old
            : {
                counter,
                progress,
                score: game.score,
                prompt: game.prompt,
                combo: game.combo,
                team: [...game.team],
                fever,
              },
        )
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      game.stop()
      stopSpeech()
      models.dispose()
    }
  }, [cam.phase, game])
  const world = settings.view !== 'camera'
  return (
    <main className="park safe" style={{ background: 'linear-gradient(130deg,' + shade + ',#10162f)' }}>
      <header>
        <button aria-label="やめる" onClick={() => setConfirm(true)}>
          {Icon.home(25)}
        </button>
        <div className="min-w-0 flex-1">
          <small style={{ color: accent }}>{place}</small>
          <h1>{title}</h1>
        </div>
        <strong>{hud.counter}</strong>
        <b key={hud.score}>★ {hud.score}</b>
      </header>
      <div className="parkTrack">
        <div style={{ width: hud.progress + '%', background: accent }} />
      </div>
      <div ref={cam.boxRef} className="parkWorld" style={{ backgroundImage: world ? cover : undefined }}>
        <video
          ref={cam.videoRef}
          muted
          playsInline
          style={{
            opacity: world ? 0 : 1,
            objectFit: duo ? 'fill' : 'cover',
            transform: settings.facing === 'user' ? 'scaleX(-1)' : undefined,
          }}
        />
        <canvas ref={gl} />
        <canvas ref={fx} />
        {cam.phase === 'intro' && (
          <CameraIntro
            title={title}
            onStart={() => {
              tapFx()
              void cam.start()
            }}
          />
        )}
        {cam.phase === 'loading' && (
          <div className="parkLoad">
            じゅんび ちゅう…
            <progress value={cam.loadPct} />
          </div>
        )}
        {cam.phase === 'error' && cam.err && <CameraError kind={cam.err} onRetry={cam.start} onBack={exit} />}
        {cam.phase === 'ready' && waiting && (
          <Align
            hint={cam.align.hint}
            skip={() => {
              cam.align.skip()
              begin()
            }}
          />
        )}
        {broken && (
          <button className="parkLoad" onClick={exit}>
            3Dが ひらけないよ ・ もどる
          </button>
        )}
        <TrackingNotice tracking={cam.tracking} />
        {!waiting && (
          <div className="parkOverlay">
            {hud.prompt && (
              <button className="parkCall" onClick={() => game.spoken && game.say(game.spoken, game.lang)}>
                {id === 'mole' ? '♪ ' : ''}
                {hud.prompt}
              </button>
            )}
            {hud.fever && <strong>フィーバー ×2</strong>}
            <div className="parkChain">
              {duo ? (
                <span>
                  🩷 {hud.team[0]}　🩵 {hud.team[1]}
                </span>
              ) : hud.combo > 1 ? (
                <span>✦ {hud.combo} れんぞく</span>
              ) : null}
            </div>
          </div>
        )}
      </div>
      {confirm && (
        <Modal onClose={() => setConfirm(false)}>
          <p className="text-center text-2xl font-black text-ink">おわりに する？</p>
          <div className="parkStop">
            <button onClick={() => setConfirm(false)}>つづける</button>
            <button onClick={exit}>おわる</button>
          </div>
        </Modal>
      )}
    </main>
  )
}
