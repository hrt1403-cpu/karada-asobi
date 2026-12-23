import { useState, useRef, useEffect } from 'react'
import { useStore } from '../session'
import { MINI_INFO, saveMini } from '../lib/mini'
import type { Mode } from '../data/stages'
import { HandTracker } from '../lib/handTrack'
import { useCameraPose } from '../lib/useCameraPose'
import { TrackingNotice } from '../lib/useTracking'
import { speak, stopSpeech } from '../lib/speech'
import { sfx } from '../lib/sfx'
import { fitCanvas, drawParticles, drawFloaters } from '../lib/fx'
import { Align } from '../components/Align'
import { Lesson } from '../components/Lesson'
import { CameraError } from '../components/CameraScreens'
import { Icon, Modal, tapFx } from '../components/ui'
import { panorama, parks, type Park } from './scenery'
import { Theatre } from './toys'
import { clamp, shine, stamp } from './run'
import { Daruma } from './daruma'
import { Harvest } from './harvest'
import { Orbit } from './orbit'
import { makeRun, drawTools } from './stage'
import './arcade.css'

export function Arcade({ id, mode, duo = false, song }: { id: Park; mode: Mode; duo?: boolean; song?: string }) {
  const { go, save, update } = useStore()
  const settings = save.settings
  const [game] = useState(() => makeRun(id, mode, song, duo))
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
  const posture =
    id === 'jump'
      ? 'jump'
      : id === 'daruma' || id === 'kick'
        ? 'knees'
        : id === 'racer' || id === 'ski' || id === 'picnic'
          ? 'shoulders'
          : 'hands'
  const cam = useCameraPose(
    settings.facing,
    (f) => {
      game.frame = f
      const unit = Math.min(f.cw, f.ch)
      tracker.update(f.hands, f.now, clamp(f.body?.S ?? unit * 0.27, 36, Math.max(36, unit * 0.65)), f.cw, f.ch)
    },
    0,
    false,
    duo,
    posture,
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
          outcome: game instanceof Daruma ? game.outcome : undefined,
          harvest: game instanceof Harvest ? { bestCombo: game.bestCombo, smashed: game.smashed } : undefined,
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
      const hands = tracker.list(now)
      const visualHands = tracker.display(now)
      if (posture !== 'hands' && game.frame && now - game.frame.now > 350) game.frame = null
      if (game.phase === 'wait') {
        seen = (
          id === 'jump'
            ? game.frame?.jumpers?.every(Boolean)
            : posture === 'hands'
              ? hands.length
              : game.frame?.body
        )
          ? seen + dt
          : 0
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
        if (game.play({ g, w, h, unit, models, hands, visualHands, dt })) game.end()
      } else {
        ended += dt
        if (game instanceof Daruma) game.play({ g, w, h, unit, models, hands, dt })
        stamp(
          g,
          w / 2,
          h * 0.45,
          game instanceof Daruma ? (game.outcome === 'out' ? 'アウト！' : 'タッチ！') : 'やったね！',
          unit * 0.115,
          '#fff78a',
        )
        if (ended > (game instanceof Daruma ? 2.35 : 1.4)) finish()
      }
      drawParticles(g, game.particles, dt)
      drawFloaters(g, game.floats, now)
      drawTools(id, { g, w, h, unit, models, hands: visualHands, dt })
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
  const world = id === 'daruma' || (id !== 'jump' && settings.view !== 'camera')
  return (
    <main
      className={'park safe ' + (id === 'slash' ? 'dojo' : id === 'jump' ? 'jumpPark' : '')}
      style={{ background: 'linear-gradient(130deg,' + shade + ',#10162f)' }}
    >
      <header>
        <button aria-label="やめる" onClick={() => setConfirm(true)}>
          {Icon.home(25)}
        </button>
        <div className="min-w-0 flex-1">
          <small style={{ color: accent }}>{place}</small>
          <h1>{title}</h1>
        </div>
        <strong>{hud.counter}</strong>
        <b key={hud.score}>
          {id === 'slash' ? '🍉' : '★'} {hud.score}
        </b>
      </header>
      <div className="parkTrack">
        <div style={{ width: hud.progress + '%', background: accent }} />
      </div>
      <div
        ref={cam.boxRef}
        className="parkWorld"
        style={{
          backgroundImage:
            waiting && cam.phase === 'ready'
              ? 'linear-gradient(#110f31,#28225c)'
              : world || id === 'jump'
                ? cover
                : undefined,
        }}
      >
        <video
          ref={cam.videoRef}
          muted
          playsInline
          style={{
            opacity: !waiting && world && id !== 'slash' ? 0 : 1,
            ...(world && id === 'slash' && !waiting
              ? {
                  inset: 'auto 1.5% 2% auto',
                  width: '17%',
                  height: '23%',
                  borderRadius: 14,
                  border: '2px solid #ffc267',
                  pointerEvents: 'none' as const,
                }
              : {}),
            objectFit: waiting || id === 'jump' ? 'contain' : duo ? 'fill' : 'cover',
            transform: settings.facing === 'user' ? 'scaleX(-1)' : undefined,
          }}
        />
        <canvas ref={gl} />
        <canvas ref={fx} />
        {cam.phase === 'intro' && (
          <Lesson
            id={duo && id === 'bubble' ? 'pair' : id}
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
            align={cam.align}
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
        {!waiting && <TrackingNotice tracking={cam.tracking} />}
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
              ) : id !== 'slash' && hud.combo > 1 ? (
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
