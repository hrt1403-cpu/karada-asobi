import { Booth, type Portrait } from './Booth'
import { useState, useEffect, useRef } from 'react'
import { useStore } from '../session'
import { CameraError } from '../components/CameraScreens'
import { openCamera, camErrorKind, type CamError } from '../lib/vision'
import { sfx, unlockAudio } from '../lib/sfx'
import { Sky, poster, aimDelta } from './flight'
import './hunt.css'

export function HuntArt() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    poster(canvas.current!.getContext('2d')!)
  }, [])
  return <canvas className="huntArt" width="400" height="210" ref={canvas} />
}

function Round({
  exit,
  finish,
  faces,
}: {
  faces: Portrait[]
  exit: () => void
  finish: (score: number, hits: number) => void
}) {
  const video = useRef<HTMLVideoElement>(null),
    surface = useRef<HTMLCanvasElement>(null)
  const [error, fail] = useState<CamError>()
  const [ready, show] = useState(false)
  const [retry, again] = useState(0)
  const [sky] = useState(() => new Sky(faces))
  const [hud, update] = useState({ score: 0, left: 30, combo: 0 })
  const held = useRef(false)
  const center = useRef<number[]>()
  useEffect(() => {
    let alive = true,
      raf = 0,
      stream: MediaStream | undefined
    const v = video.current!,
      c = surface.current!,
      g = c.getContext('2d')!
    let last = 0,
      next = 0,
      dx = 0,
      dy = 0
    function orient(event: DeviceOrientationEvent) {
      if (event.alpha === null || event.beta === null || event.gamma === null) return
      const [a, b, r] = [event.alpha, event.beta, event.gamma].map((x) => (x * Math.PI) / 180)
      // Direction of the rear camera, independent of screen rotation.
      const yaw = Math.atan2(-Math.sin(r), Math.sin(b) * Math.cos(r)) - a
      const pitch = Math.asin(-Math.cos(b) * Math.cos(r))
      const origin = (center.current ??= [yaw, pitch])
      dx = Math.max(-0.29, Math.min(0.29, aimDelta(yaw, origin[0]) * 1.15))
      dy = Math.max(-0.24, Math.min(0.24, (origin[1] - pitch) * 1.1))
    }
    function stop() {
      cancelAnimationFrame(raf)
      window.removeEventListener('deviceorientation', orient)
      stream?.getTracks().forEach((t) => t.stop())
    }
    function tick(now: number) {
      const dt = Math.min(0.06, (now - last) / 1000)
      last = now
      const ratio = Math.min(devicePixelRatio, 1.7)
      const w = c.clientWidth,
        h = c.clientHeight
      if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) {
        c.width = Math.round(w * ratio)
        c.height = Math.round(h * ratio)
        g.setTransform(ratio, 0, 0, ratio, 0, 0)
        center.current = undefined
      }
      sky.aim.x += (dx - sky.aim.x) * Math.min(1, dt * 14)
      sky.aim.y += (dy - sky.aim.y) * Math.min(1, dt * 14)
      if (held.current) sky.fire()
      sky.draw(g, w, h, dt)
      if (now >= next) {
        next = now + 90
        update({
          score: sky.score,
          left: Math.max(0, Math.ceil(30 - sky.time)),
          combo: sky.time - sky.lastHit < 1.6 ? sky.combo : 0,
        })
      }
      if (sky.time >= 30.85) {
        stop()
        finish(sky.score, sky.hits)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    async function begin() {
      try {
        stream = await openCamera('environment')
        if (!alive) {
          stop()
          return
        }
        v.srcObject = stream
        await v.play()
        if (!alive) return
        show(true)
        window.addEventListener('deviceorientation', orient)
        last = performance.now()
        raf = requestAnimationFrame(tick)
      } catch (e) {
        stop()
        if (alive) fail((e as { kind?: CamError }).kind ?? camErrorKind(e))
      }
    }
    void begin()
    return () => {
      alive = false
      stop()
      v.srcObject = null
    }
  }, [retry, sky, finish])
  if (error)
    return (
      <CameraError
        kind={error}
        onRetry={() => {
          fail(undefined)
          again((i) => i + 1)
        }}
        onBack={exit}
      />
    )
  return (
    <>
      <div className="huntGoal">
        <b>★ {hud.score}</b>
        <strong>{hud.combo > 1 ? '×' + hud.combo + ' コンボ' : 'きいろの たま'}</strong>
        <b>{hud.left} びょう</b>
      </div>
      <div className="lens">
        <video ref={video} playsInline muted />
        <canvas
          ref={surface}
          onPointerDown={(e) => {
            if (!ready) return
            const b = e.currentTarget.getBoundingClientRect()
            sky.fire((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)
          }}
        />
        {!ready && <strong>じゅんびちゅう…</strong>}
      </div>
      <div className="huntActions">
        <button
          onClick={() => {
            center.current = undefined
          }}
        >
          ねらいを もどす
        </button>
        <button
          className="blast"
          disabled={!ready}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            held.current = true
            sky.fire()
          }}
          onLostPointerCapture={() => (held.current = false)}
          onPointerCancel={() => (held.current = false)}
          onPointerUp={() => (held.current = false)}
          onClick={(e) => {
            if (e.detail === 0) sky.fire()
          }}
        >
          🟡 シュート
        </button>
      </div>
    </>
  )
}

export function Hunt() {
  const { go } = useStore()
  const faces = useRef<Portrait[]>([])
  const [booth, showBooth] = useState(false)
  function clearFaces() {
    for (const face of faces.current) face.width = 0
    faces.current.length = 0
  }
  useEffect(() => {
    function leave() {
      clearFaces()
      showBooth(false)
      start(false)
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      clearFaces()
    }
  }, [])
  const [playing, start] = useState(false)
  const [result, end] = useState<number[]>()
  function exit() {
    clearFaces()
    if (booth) {
      showBooth(false)
      return
    }
    if (playing) {
      start(false)
      return
    }
    if (new URLSearchParams(location.search).get('game') === 'hunt')
      history.replaceState(null, '', location.pathname)
    go({ name: 'minis' })
  }
  function begin() {
    unlockAudio()
    sfx.tap()
    const orientation = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<string>
    }
    try {
      void orientation?.requestPermission?.().catch(() => {})
    } catch {
      /* Direct taps still work. */
    }
    end(undefined)
    showBooth(false)
    start(true)
  }
  function finish(score: number, hits: number) {
    start(false)
    clearFaces()
    end([score, hits])
    sfx.fanfare()
  }
  return (
    <main className="hunt safe">
      <div className="huntTop">
        <button onClick={exit}>‹ もどる</button>おうちハンター <span>✦</span>
      </div>
      {booth ? (
        <Booth faces={faces.current} exit={exit} begin={begin} />
      ) : playing ? (
        <Round faces={faces.current} exit={exit} finish={finish} />
      ) : (
        <section>
          <HuntArt />
          <h1>{result ? '★ ' + result[0] + ' てん' : 'そらとぶ プニたち'}</h1>
          {result ? (
            <p>
              {result[1]}ひき ゲット！
              <br />
              ナイス チャレンジ！
            </p>
          ) : (
            <p>
              スマホを うごかして ねらおう！
              <br />
              おしっぱなしで れんしゃ！
            </p>
          )}
          <button
            className="blast"
            onClick={() => {
              unlockAudio()
              sfx.tap()
              end(undefined)
              showBooth(true)
            }}
          >
            📷 かおを とって あそぶ
          </button>
          <button onClick={begin}>🟡 かおを とらずに あそぶ</button>
          <small>
            とっていいか きいてね。たちどまって あそぼう。
            <br />
            顔はこの１回だけ使い、終了時に消します。保存・送信はしません。
          </small>
        </section>
      )}
    </main>
  )
}
