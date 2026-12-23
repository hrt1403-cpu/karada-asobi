import { useEffect, useRef, useState } from 'react'
import { fitCanvas, drawFloaters, drawParticles } from '../lib/fx'
import { BodyFigure } from '../components/BodyFigure'
import { Theatre } from './toys'
import { panorama, type Park } from './scenery'
import { rehearsal } from './demo'
import { drawTools } from './stage'
import { clamp, type Stage } from './run'

export function PlayDemo({ id, pair, step }: { id: Park; pair: boolean; step: number }) {
  const gl = useRef<HTMLCanvasElement>(null),
    fx = useRef<HTMLCanvasElement>(null)
  const [cover] = useState(() => panorama(id))
  const [score, setScore] = useState(0)
  const [failed, setFailed] = useState(false)
  const cue = useRef({ step, start: performance.now() })
  useEffect(() => {
    cue.current = { step, start: performance.now() }
  }, [step])
  useEffect(() => {
    let models: Theatre
    try {
      models = new Theatre(gl.current!)
    } catch {
      setFailed(true)
      return
    }
    let round: ReturnType<typeof rehearsal> | undefined,
      width = 0,
      height = 0,
      raf = 0
    // Hold at the end of each spoken line if the voice needs more time.
    const beats =
      id === 'hoops' || id === 'racer'
        ? [0, 1.1, 2.45, 4.85]
        : id === 'daruma'
          ? [0, 2.45, 4.74, 7.1]
          : id === 'jump'
            ? [0, 1.4, 2.65, 3.84]
            : [0, 0.64, 1.83, 3.84, 6.12, 9.48]
    function draw(now: number) {
      const c = fx.current
      if (!c) return
      raf = requestAnimationFrame(draw)
      const { step, start } = cue.current
      const goal = beats[step] + (beats[step + 1] - beats[step]) * clamp((now - start) / 2850)
      if (!c.clientWidth || !c.clientHeight) return
      const w = c.clientWidth,
        h = c.clientHeight
      if (!round || width !== w || height !== h) {
        width = w
        height = h
        round = rehearsal(id, pair, w, h)
      }
      const { game, frame } = round
      if (goal - game.time < 1 / 60 || (id === 'mole' && game.hits && game.time >= 3.03)) return
      const { g } = fitCanvas(c)
      const dt = Math.min(0.1, goal - game.time)
      const stage: Stage = { w, h, g, models, unit: Math.min(w, h), dt, hands: [] }
      models.begin(w, h, now)
      frame(stage)
      drawParticles(g, game.particles, dt)
      drawFloaters(g, game.floats, now)
      drawTools(id, stage)
      models.end()
      if (game.score) setScore(game.score)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      models.dispose()
    }
  }, [id, pair])
  return (
    <div
      className="relative my-2 min-h-[168px] w-full flex-1 overflow-hidden rounded-3xl"
      style={{ background: cover + ' center / cover' }}
      aria-hidden
    >
      <canvas ref={gl} className="absolute inset-0 h-full w-full" />
      <canvas ref={fx} className="absolute inset-0 h-full w-full" />
      {(id === 'hoops' || id === 'racer' || id === 'kick' || id === 'ski' || id === 'picnic') && (
        <div
          className="absolute left-2 top-2 rounded-2xl bg-white/90 transition-transform duration-700"
          style={{
            transform:
              step === 0
                ? 'none'
                : id === 'racer'
                  ? step === 1
                    ? 'rotate(-17deg)'
                    : 'rotate(17deg)'
                  : id === 'ski'
                    ? 'rotate(18deg)'
                    : id === 'picnic'
                      ? 'translateX(38px)'
                      : 'none',
          }}
        >
          <BodyFigure
            action={id === 'hoops' && step === 1 ? 'bothHands' : id === 'kick' && step === 2 ? 'oneLeg' : 'idle'}
            size={Math.min(90, innerHeight * 0.13)}
          />
        </div>
      )}
      {id === 'slash' && step === 3 && (
        <strong className="absolute left-2 top-2 rounded-full bg-purple-950 px-3 py-1 text-yellow-100">
          ばくだんは よけよう！
        </strong>
      )}
      <strong className="absolute right-2 top-2 rounded-full bg-yellow-200 px-3 py-1 text-indigo-950">
        ★ {score}
      </strong>
      {(id === 'mole' || id === 'bubble') && (
        <strong className="absolute left-2 top-2 rounded-full bg-red-600 px-3 py-1">
          {id === 'mole' ? 'Touch red!' : 'RED ×3'}
        </strong>
      )}
      {failed && (
        <span className="absolute inset-0 grid place-items-center bg-indigo-950/85">3Dが ひらけないよ</span>
      )}
    </div>
  )
}
