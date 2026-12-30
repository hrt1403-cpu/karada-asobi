import { useState, useRef, useEffect } from 'react'
import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision'
import { useStore } from '../session'
import { CameraError } from '../components/CameraScreens'
import { openCamera, camErrorKind, type CamError } from '../lib/vision'
import { sfx, unlockAudio } from '../lib/sfx'
import { patch, locate, colors, type Target } from './scan'
import './hunt.css'

export function HuntArt() {
  return (
    <svg viewBox="0 0 400 210" aria-hidden className="huntArt">
      <defs>
        <linearGradient id="room" x2="0" y2="1">
          <stop stopColor="#9b63ff" />
          <stop offset="1" stopColor="#272072" />
        </linearGradient>
        <linearGradient id="mug" x2=".5" y2="1">
          <stop stopColor="#fff796" />
          <stop offset=".55" stopColor="#ffbc25" />
          <stop offset="1" stopColor="#fa6124" />
        </linearGradient>
      </defs>
      <rect width="400" height="210" fill="url(#room)" />
      <path fill="#34207b" d="M0 120L400 100V210H0Z" />
      <path fill="#58e8ff" d="M18 14H118V105H18Z" />
      <path stroke="white" strokeWidth="6" d="M68 13V106M15 59H119" />
      <circle fill="#fff599" cx="94" cy="34" r="14" />
      <path fill="#55deb8" d="M346 122Q283 23 339 85Q338 0 358 77Q418 14 364 121Z" />
      <path fill="#ff7295" d="M320 108H385L375 164H331Z" />
      <ellipse cx="200" cy="172" rx="93" ry="15" fill="#191158" />
      <path d="M241 87C302 74 292 148 238 135" fill="none" stroke="#ff9d25" strokeWidth="16" />
      <path d="M141 70L153 149Q199 177 243 148L253 70Z" fill="url(#mug)" />
      <ellipse cx="197" cy="70" rx="56" ry="15" fill="#fff6a8" />
      <ellipse cx="197" cy="71" rx="47" ry="9" fill="#974426" />
      <path
        d="M163 95L167 130M184 50Q169 36 186 20M208 46Q196 34 212 17"
        stroke="#fff9"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
      />
      <g className="huntRing" fill="none" stroke="#69ffea" strokeWidth="6" strokeLinecap="round">
        <circle cx="200" cy="106" r="85" strokeDasharray="53 80.52" />
        <path d="M200 8V34M200 178V204M102 106H128M272 106H298" />
      </g>
      <path fill="#ffef66" d="M67 114L78 141L105 151L78 161L67 188L57 161L30 151L57 141Z" />
    </svg>
  )
}
type Mode = 'things' | 'colors'
const model =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite'
async function load(signal: AbortSignal) {
  const response = await fetch(model, { signal, referrerPolicy: 'no-referrer' })
  if (!response.ok) throw Error('model')
  const modelAssetBuffer = new Uint8Array(await response.arrayBuffer())
  const files = await FilesetResolver.forVisionTasks(
    new URL(import.meta.env.BASE_URL + 'mediapipe/wasm', location.href).href,
  )
  return ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    scoreThreshold: 0.32,
    maxResults: 12,
    runningMode: 'VIDEO',
  })
}
function Lens({ initial, finish }: { initial: Mode; finish: (list: string[]) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, fail] = useState<CamError>()
  const [frameSize, size] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const v = video.current
    if (!v) return
    const resize = () => {
      const scale = Math.min(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight)
      if (Number.isFinite(scale)) size({ width: v.videoWidth * scale, height: v.videoHeight * scale })
    }
    const obs = new ResizeObserver(resize)
    obs.observe(v)
    v.addEventListener('resize', resize)
    return () => {
      obs.disconnect()
      v.removeEventListener('resize', resize)
    }
  }, [error])
  const [retry, again] = useState(0)
  const [mode, choose] = useState(initial)
  const [fallback, warn] = useState(false)
  const [ready, show] = useState(false)
  const [color, select] = useState(0)
  const [items, collect] = useState<string[]>([])
  const [targets, mark] = useState<Target[]>([])
  const [hit, burst] = useState<Target>()
  const hold = useRef(0)
  const seen = useRef<string[]>([])
  const tint = useRef(0)
  function next() {
    tint.current = (tint.current + 1) % colors.length
    select(tint.current)
    mark([])
  }
  useEffect(() => {
    const v = video.current!
    const ctrl = new AbortController()
    let stream: MediaStream | undefined,
      detector: ObjectDetector | undefined,
      timer = 0
    let alive = true
    const stop = () => {
      stream?.getTracks().forEach((t) => t.stop())
      detector?.close()
      detector = undefined
    }
    const fallbackToColors = () => {
      if (alive) {
        mark([])
        show(false)
        warn(true)
        choose('colors')
      }
    }
    async function start() {
      try {
        stream = await openCamera('environment')
        if (!alive) {
          stop()
          return
        }
        v.srcObject = stream
        await v.play()
      } catch (e) {
        if (alive) {
          stop()
          fail(camErrorKind(e))
        }
        return
      }
      if (!alive) return
      if (mode === 'things') {
        const timeout = setTimeout(() => {
          ctrl.abort()
          fallbackToColors()
        }, 12000)
        try {
          detector = await load(ctrl.signal)
        } catch {
          fallbackToColors()
          return
        } finally {
          clearTimeout(timeout)
        }
        if (!alive) {
          stop()
          return
        }
      }
      const buffer = document.createElement('canvas')
      buffer.width = 96
      buffer.height = 72
      const g = buffer.getContext('2d', { willReadFrequently: true })!
      show(true)
      let prev: Target[] = []
      let frame = -1
      function scan() {
        const now = performance.now()
        if (v.readyState < 2 || v.currentTime === frame || now < hold.current || document.hidden) {
          mark([])
          prev = []
          return
        }
        frame = v.currentTime
        let found: Target[]
        if (detector) {
          try {
            found = locate(detector.detectForVideo(v, now).detections, v.videoWidth, v.videoHeight)
          } catch {
            fallbackToColors()
            return
          }
        } else {
          g.drawImage(v, 0, 0, 96, 72)
          found = patch(g.getImageData(0, 0, 96, 72).data, 96, 72, tint.current)
        }
        mark(
          found
            .filter(
              (t) =>
                !seen.current.includes(t.name) &&
                prev.some((p) => p.name === t.name && Math.hypot(p.x - t.x, p.y - t.y) < 0.14),
            )
            .slice(0, 5),
        )
        prev = found
      }
      timer = window.setInterval(scan, mode === 'things' ? 200 : 115)
    }
    void start()
    return () => {
      alive = false
      clearInterval(timer)
      ctrl.abort()
      stop()
      v.srcObject = null
    }
  }, [mode, retry])
  useEffect(() => {
    if (!hit) return
    const id = setTimeout(() => {
      burst(undefined)
      if (items.length === 3) finish(items)
    }, 850)
    return () => clearTimeout(id)
  }, [hit, items, finish])
  function fire(t: Target) {
    if (
      t.name === undefined ||
      seen.current.includes(t.name) ||
      performance.now() < hold.current ||
      !targets.includes(t)
    )
      return
    hold.current = performance.now() + 850
    sfx.slice()
    sfx.sparkle()
    mark([])
    burst(t)
    seen.current = [...seen.current, t.name]
    collect(seen.current)
    if (mode === 'colors') next()
  }
  if (error)
    return (
      <CameraError
        kind={error}
        onBack={() => finish([])}
        onRetry={() => {
          fail(undefined)
          again((n) => n + 1)
        }}
      />
    )
  return (
    <>
      <div className="huntGoal">
        {!ready
          ? 'じゅんびちゅう…'
          : mode === 'things'
            ? 'ちがう ものを ３つ さがそう！'
            : colors[color] + ' を さがそう！'}{' '}
        <b>{items.length}/3</b>
      </div>
      <div className="lens">
        <video ref={video} playsInline muted />
        <div className="viewfinder" style={frameSize}>
          {targets.map((t, i) => (
            <button
              key={t.name + i}
              className="lock"
              style={{ left: t.x * 100 + '%', top: t.y * 100 + '%' }}
              onClick={() => fire(t)}
              aria-label={t.name}
            >
              <span>★</span>
            </button>
          ))}
          {hit && (
            <div className="starHit" style={{ left: hit.x * 100 + '%', top: hit.y * 100 + '%' }}>
              {Array.from({ length: 12 }, (_, i) => (
                <i key={i} style={{ transform: 'rotate(' + i * 30 + 'deg)' }}>
                  <b>★</b>
                </i>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="huntHint" role="status">
        {hit
          ? '✨ ' + hit.name + ' ゲット！'
          : targets.length
            ? '⭐ ほしを タッチ！'
            : !ready
              ? 'カメラと にんしきを じゅんびちゅう'
              : mode === 'things'
                ? '☕ コップ　🪑 いす　📕 ほん など'
                : 'いろを おおきく うつそう'}
      </div>
      {fallback && <small>ものの にんしきが つかえないので いろで あそぼう</small>}
      <div className="huntActions">
        {mode === 'things' ? (
          <button
            onClick={() => {
              show(false)
              mark([])
              choose('colors')
            }}
          >
            🌈 いろに かえる
          </button>
        ) : (
          <button
            disabled={!!hit}
            onClick={() => {
              do {
                next()
              } while (seen.current.includes(colors[tint.current]))
            }}
          >
            べつの いろ
          </button>
        )}
        <button
          className="blast"
          disabled={!targets.length}
          onClick={() => {
            if (targets.length)
              fire(
                [...targets].sort(
                  (a, b) => Math.hypot(a.x - 0.5, a.y - 0.5) - Math.hypot(b.x - 0.5, b.y - 0.5),
                )[0],
              )
          }}
        >
          ★ シュート
        </button>
      </div>
    </>
  )
}
export function Hunt() {
  const { go } = useStore()
  const [mode, start] = useState<Mode>()
  const [result, end] = useState<string[]>([])
  function exit() {
    if (mode) {
      start(undefined)
      return
    }
    if (new URLSearchParams(location.search).get('game') === 'hunt')
      history.replaceState(null, '', location.pathname)
    go({ name: 'minis' })
  }
  function begin(m: Mode) {
    unlockAudio()
    sfx.tap()
    start(m)
  }
  function finish(list: string[]) {
    start(undefined)
    end(list)
    if (list.length) sfx.fanfare()
  }
  return (
    <main className="hunt safe">
      <div className="huntTop">
        <button onClick={exit}>‹ もどる</button>おうちハンター <span>✦</span>
      </div>
      {mode ? (
        <Lens initial={mode} finish={finish} />
      ) : result.length ? (
        <section>
          <HuntArt />
          <h1>⭐ ３つ みつけた！</h1>
          {result.map((name) => (
            <p key={name}>{name}</p>
          ))}
          <button className="blast" onClick={() => end([])}>
            もういっかい
          </button>
        </section>
      ) : (
        <section>
          <HuntArt />
          <h1>おうちハンター</h1>
          <p>
            カメラで さがして
            <br />
            ほしが でたら タッチ！
          </p>
          <button className="blast" onClick={() => begin('things')}>
            🔍 ものさがし
          </button>
          <button onClick={() => begin('colors')}>🌈 いろさがし</button>
          <small>
            たちどまって あそぼう。ひとや どうぶつに むけないでね。
            <br />
            背面カメラを使います。映像は端末内で処理し、保存・送信しません。
          </small>
        </section>
      )}
    </main>
  )
}
