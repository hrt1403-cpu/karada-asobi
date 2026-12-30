import { Takeoff } from '../lib/jump'
import { useState, useEffect, useRef } from 'react'
import { useStore } from '../session'
import { useCameraPose } from '../lib/useCameraPose'
import { Align } from '../components/Align'
import { CameraError } from '../components/CameraScreens'
import { TrackingNotice } from '../lib/useTracking'
import { sfx, unlockAudio } from '../lib/sfx'
import { Ink, inks } from './ink'
import './paint.css'

export function PaintArt() {
  return (
    <svg viewBox="0 0 400 200" className="paintArt" aria-hidden>
      <path d="M0 0H400V200H0Z" fill="#251456" />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(400 0) scale(-1 1)' : ''}>
          <defs>
            <radialGradient id={'goo' + i} cx=".36" cy=".24" r=".85">
              {inks[i].map((c, j) => (
                <stop key={c} offset={j * 0.5} stopColor={c} />
              ))}
            </radialGradient>
          </defs>
          <path
            d="M0 0H50Q78 110 130 32Q150 7 152 31Q142 69 183 52Q207 49 173 85L135 154Q149 207 117 164Q78 130 80 200H0Z"
            fill={inks[i][1]}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <circle
              key={n}
              cx={18 + n * 24}
              cy={100 + 82 * Math.sin(n * 5)}
              r={6 + (n % 3) * 3}
              fill={'url(#goo' + i + ')'}
            />
          ))}
          <g className="gooFace">
            <circle cx="105" cy="104" r="62" fill={'url(#goo' + i + ')'} stroke="#fff" strokeWidth="4" />
            <path d="M62 79Q73 60 94 58" stroke="#fff9" strokeWidth="9" strokeLinecap="round" fill="none" />
            {[91, 135].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="98" rx="13" ry="19" fill="white" />
                <ellipse cx={x + 4} cy="100" rx="7" ry="11" fill="#211446" />
              </g>
            ))}
            <path d="M94 126Q116 131 139 121Q120 162 94 126" fill="#341443" />
          </g>
        </g>
      ))}
      <path fill="#ffdf40" stroke="white" strokeWidth="4" d="M214 26L165 111H194L184 175L236 84H207Z" />
    </svg>
  )
}
type Result = { url: string; score: number[]; hits: number[] }
function Studio({ finish, exit }: { finish: (r: Result) => void; exit: () => void }) {
  const {
    save: { settings },
  } = useStore()
  const canvas = useRef<HTMLCanvasElement>(null)
  const ink = useRef<Ink | null>(null)
  const elapsed = useRef(-3)
  const lastSeen = useRef([0, 0])
  const [clock, setClock] = useState(-3)
  const [score, setScore] = useState([0, 0])
  const [missing, setMissing] = useState(-1)
  const [jumps] = useState(() => [new Takeoff(), new Takeoff()])
  const cam = useCameraPose(
    settings.facing,
    (f) => {
      const game = ink.current
      if (!game) return
      for (const h of f.hands) lastSeen.current[h.id.startsWith('2') ? 1 : 0] = f.now
      if (lastSeen.current.some((t) => f.now - t > 650) || elapsed.current < 0 || elapsed.current >= 30) return
      // Alternate simultaneous overpainting priority across time slices.
      const order = Math.floor(elapsed.current * 10) % 2
      const hands = [...f.hands].sort(
        (a, b) => (Number(a.id.startsWith('2')) - Number(b.id.startsWith('2'))) * (order ? 1 : -1),
      )
      for (const h of hands) game.stroke({ ...h, x: h.x / f.cw, y: h.y / f.ch }, f.now, elapsed.current >= 20)
      f.jumpers?.forEach((body, i) => {
        if (!jumps[i].sample(body, f.now)) return
        const hand = hands.find((h) => Number(h.id.startsWith('2')) === i)
        if (!hand) return
        game.splash(
          (hand.x / f.cw) * game.w,
          (hand.y / f.ch) * game.h,
          i,
          Math.min(game.w, game.h) * 0.26,
          -Math.PI / 2,
        )
        game.hits[i]++
        sfx.boom()
      })
      game.special(f.now)
    },
    0,
    false,
    true,
    'hands',
    true,
  )
  const live = cam.align.done
  useEffect(() => {
    if (!live) return
    const c = canvas.current!,
      g = c.getContext('2d')!
    const aspect = Math.max(0.55, Math.min(2, c.clientWidth / c.clientHeight))
    c.width = Math.round(920 * Math.min(1, aspect))
    c.height = Math.round(920 / Math.max(1, aspect))
    const game = (ink.current = new Ink(c.width, c.height))
    let prev = performance.now(),
      raf = 0,
      update = 0,
      beat = -4
    function tick(now: number) {
      const dt = Math.max(0, Math.min(0.08, (now - prev) / 1000))
      prev = now
      const lost = lastSeen.current.findIndex((t) => now - t > 650)
      setMissing(lost)
      if (lost === -1) elapsed.current += dt
      const t = elapsed.current
      if (Math.floor(t) !== beat) {
        beat = Math.floor(t)
        setClock(beat)
        if (t < 0 || t >= 25) sfx.tick()
        if (beat === 0 || beat === 20) sfx.success()
      }
      game.draw(g, dt, now)
      if (t >= 30) {
        sfx.fanfare()
        finish({ url: game.layer.toDataURL(), score: game.score(), hits: game.hits })
        return
      }
      if (now > update) {
        setScore(game.score())
        update = now + 260
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ink.current = null
    }
  }, [live, finish])
  return (
    <>
      {live && (
        <div className="inkHUD">
          <b>① {score[0]}%</b>
          <strong>
            {clock >= 20 ? '🌈 ' : ''}
            {30 - Math.max(0, clock)}s
          </strong>
          <b>② {score[1]}%</b>
        </div>
      )}
      <div ref={cam.boxRef} className={'paintStage ' + (live ? 'playing ' : '') + (clock >= 20 ? 'rainbow' : '')}>
        <video
          ref={cam.videoRef}
          playsInline
          muted
          style={{ transform: settings.facing === 'user' ? 'scaleX(-1)' : '' }}
        />
        {cam.phase === 'intro' && (
          <div className="paintIntro">
            <PaintArt />
            <h1>ペイントバトル</h1>
            <p>
              <span>① ピンク</span>　VS　<span>② ブルー</span>
            </p>
            <p>
              ふたりで はなれて ならぼう！
              <br />
              てを ふって たくさん ぬったら かち！
              <br />
              <small>りょうてを ぐるぐる 🌀　ジャンプで 💥</small>
            </p>
            <button
              onClick={() => {
                unlockAudio()
                sfx.tap()
                void cam.start()
              }}
            >
              ▶ ふたりで はじめる
            </button>
            <small>
              スマホは よこむき。あしまで うつすと ジャンプも できるよ！
              <br />
              カメラの映像は保存・送信しません。
            </small>
          </div>
        )}
        {cam.phase === 'loading' && <div className="inkMessage">カメラの じゅんびちゅう…</div>}
        {cam.phase === 'error' && cam.err && <CameraError kind={cam.err} onBack={exit} onRetry={cam.start} />}
        {cam.phase === 'ready' && !live && <Align align={cam.align} skip={cam.align.skip} />}
        {live && (
          <>
            <canvas ref={canvas} />
            {missing !== -1 ? (
              <div className="inkMessage">{missing === 0 ? '① ひだり' : '② みぎ'}の てを みせてね</div>
            ) : clock < 0 ? (
              <div className="inkMessage">{-clock}</div>
            ) : clock === 20 ? (
              <div className="inkMessage feverText">🌈 フィーバー！</div>
            ) : null}
            <TrackingNotice tracking={cam.tracking} />
          </>
        )}
      </div>
    </>
  )
}
export function PaintBattle() {
  const { go } = useStore()
  const [result, finish] = useState<Result | null>(null)
  const exit = () => {
    if (new URLSearchParams(location.search).get('game') === 'paint')
      history.replaceState(null, '', location.pathname)
    go({ name: 'minis' })
  }
  const [a, b] = result?.score ?? [0, 0]
  return (
    <main className="inkRoom safe">
      <div className="inkTop">
        <button onClick={exit}>‹ もどる</button> ペイントバトル <span>ふたり</span>
      </div>
      {!result ? (
        <Studio finish={finish} exit={exit} />
      ) : (
        <div className="paintIntro finalPaint">
          <h1>{a === b ? 'ひきわけ！' : (a > b ? 'ピンク' : 'ブルー') + 'の かち！'}</h1>
          <p>
            <span>① {a}%</span>　<span>② {b}%</span>
          </p>
          <img src={result.url} alt="ふたりで かいた え" />
          <p>ふたりで {result.hits[0] + result.hits[1]}かい ぬったよ！</p>
          <button onClick={() => finish(null)}>↻ もういっかい</button>
          <a href={result.url} download="paint-battle.png">
            えを ほぞん
          </a>
        </div>
      )}
    </main>
  )
}
