import { TrackingNotice, type useTracking } from '../lib/useTracking'
import { Align, useAlign } from './Align'
import { AnimatePresence, motion } from 'framer-motion'
import { useStore } from '../App'
import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { Mascot, type Mood } from './Mascot'
import { BigButton, Icon, IconButton, Modal, tapFx } from './ui'
import { CameraError, CameraIntro } from '../screens/Game'
import type { CamPhase } from '../lib/useCameraPose'
import type { CamError } from '../lib/vision'
import type { Lang } from '../data/actions'
import { svgUrl } from '../lib/art'
import type { Word } from '../data/words'

/** Picture of a word for the question card (so pre-readers know what to look for). */
export function WordPic({ w, size = 44 }: { w: Word; size?: number }) {
  if (w.cat === 'color') return <span className="inline-block rounded-full border-[3px] border-ink" style={{ width: size, height: size, background: w.color }} />
  if (w.cat === 'number') return <span className="inline-grid place-items-center rounded-full border-[3px] border-ink bg-white font-black text-ink" style={{ width: size, height: size, fontSize: size * 0.62 }}>{w.n}</span>
  return <img src={svgUrl(w.svg!)} width={size} height={size} alt="" />
}

export interface ShellProps {
  title: string
  done: number
  total: number
  score: number
  prompt: { show: string; lang: Lang; word: Word; key: number } | null
  mood: Mood
  bubble: string
  bounce: number
  canvasRef: RefObject<HTMLCanvasElement>
  cam: { tracking:ReturnType<typeof useTracking>; duo:boolean; align: ReturnType<typeof useAlign>; videoRef: RefObject<HTMLVideoElement>; boxRef: RefObject<HTMLDivElement>; phase: CamPhase; err: CamError | null; loadPct: number; start: () => void }
  mirror: boolean
  glRef: RefObject<HTMLCanvasElement>
  gameView: boolean
  waiting: boolean
  onListen: () => void
  onExit: () => void
  onBegin: () => void
  children?: ReactNode
  /** time-attack games: a time bar instead of question dots */
  timer?: { left: number; total: number; fever?: boolean }
  hideListen?: boolean
}

export function MiniShell(p: ShellProps) {
  const {remote}=useStore()
  useEffect(()=>{
    if (!remote) return
    if(p.cam.phase!=="intro") return
    const timer=setTimeout(p.cam.start,3200)
    return ()=>clearTimeout(timer)
  },[p.cam.phase])
  const [confirm, setConfirm] = useState(false)
  const { cam } = p
  return (
    <div className="safe fixed inset-0 flex flex-col gap-2 bg-ink text-white">
      <div className="flex items-center gap-2">
        <IconButton label="やめる" onClick={() => setConfirm(true)} color="rgba(255,255,255,.14)" className="!h-12 !w-12 !shadow-none">{Icon.home(26)}</IconButton>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-black opacity-80">{p.title}</div>
          {p.timer ? (
            <div className="mt-1 flex items-center gap-2">
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${Math.max(0, p.timer.left / p.timer.total) * 100}%`, background: p.timer.fever ? 'linear-gradient(90deg,#ff4d6d,#ffe14d,#3ddc84,#3d8bff)' : p.timer.left <= 10 ? '#FF5E4D' : '#FFC93C' }} />
              </div>
              <span className="w-9 text-right font-black tabular-nums">{Math.ceil(Math.max(0, p.timer.left))}</span>
            </div>
          ) : (
            <div className="mt-1 flex gap-1">
              {Array.from({ length: p.total }, (_, i) => <div key={i} className="h-2.5 flex-1 rounded-full" style={{ background: i < p.done ? '#FFC93C' : 'rgba(255,255,255,.22)' }} />)}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-black text-ink">{Icon.star(20)} <motion.span key={p.score} initial={{scale:1.55,color:"#e64d18"}} animate={{scale:1,color:"#24325f"}} className="tabular-nums">{p.score}</motion.span></div>
      </div>

      <div ref={cam.boxRef} className="relative flex-1 overflow-hidden rounded-[28px] bg-[#101736]">
        {p.gameView && <div className="absolute inset-0 bg-gradient-to-b from-[#3FA4F5] to-[#E6F7FF]" />}
        {/* the camera keeps running for recognition; in game view its image is simply not shown */}
        <video ref={cam.videoRef} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{ objectFit:cam.duo?'fill':'cover',transform: p.mirror ? 'scaleX(-1)' : undefined, opacity: p.gameView ? 0 : 0.85 }} />
        {/* 3D world + game objects (WebGL), then a 2D layer for trails, sparkles and labels */}
        <canvas ref={p.glRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        <canvas ref={p.canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        {p.children}
        <TrackingNotice tracking={cam.tracking}/>

        <AnimatePresence mode="wait">
          {p.prompt && (
            <motion.div key={p.prompt.key} className="absolute inset-x-3 top-3 flex items-center gap-3 rounded-[24px] bg-white px-3 py-2 text-ink shadow-pop"
              initial={{ y: -40, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <WordPic w={p.prompt.word} size={50} />
              <div className="min-w-0 flex-1">
                <span className="rounded-full px-2 py-0.5 text-[11px] font-black text-white" style={{ background: p.prompt.lang === 'en' ? '#3D8BFF' : '#FF5E4D' }}>{p.prompt.lang === 'en' ? 'English' : 'にほんご'}</span>
                <div className="jp font-black leading-[1.05]" style={{ fontSize: 'clamp(24px, 7vw, 40px)' }}>{p.prompt.show}</div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {p.waiting && cam.phase === 'ready' && (
          <Align hint={cam.align.hint} skip={()=>{cam.align.skip(); p.onBegin()}}/>
        )}
        {cam.phase === 'intro' && <CameraIntro title={p.title} onStart={() => { tapFx(); cam.start() }} />}
        {cam.phase === 'loading' && (
          <div className="absolute inset-0 grid place-items-center bg-[#2C3B73]/90 p-6 text-center">
            <div>
              <Mascot mood="think" size={110} />
              <p className="mt-3 text-2xl font-black">じゅんび ちゅう…</p>
              <div className="mx-auto mt-3 h-4 w-56 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-sun" style={{ width: `${Math.max(8, cam.loadPct * 100)}%` }} /></div>
            </div>
          </div>
        )}
        {cam.phase === 'error' && cam.err && <CameraError kind={cam.err} onRetry={cam.start} onBack={p.onExit} />}

        {cam.phase === 'ready' && !p.waiting && (
          <div className="pointer-events-none absolute bottom-1 left-1 flex items-end">
            <Mascot mood={p.mood} size={80} bounceKey={p.bounce} />
            <AnimatePresence>
              {p.bubble && (
                <motion.div key={p.bubble} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
                  className="mb-12 -ml-2 max-w-[55vw] rounded-[18px] rounded-bl-md bg-white px-3 py-1.5 text-[15px] font-black leading-snug text-ink shadow-popsm">
                  {p.bubble}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {!p.hideListen && <div className="flex items-center justify-center gap-3 pb-1">
        <button onClick={() => { tapFx(); p.onListen() }} disabled={!p.prompt}
          className="btn3d flex h-14 max-w-[260px] flex-1 items-center justify-center gap-2 rounded-[22px] bg-sky text-lg font-black disabled:opacity-40" aria-label="もういちど きく">
          {Icon.speaker()} もういちど きく
        </button>
      </div>}

      {confirm && (
        <Modal onClose={() => setConfirm(false)}>
          <div className="text-center text-ink">
            <Mascot mood="think" size={90} />
            <p className="mt-2 text-2xl font-black">おわりに する？</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <BigButton onClick={() => setConfirm(false)} color="#22C3A6" className="text-xl">つづける</BigButton>
              <BigButton onClick={p.onExit} color="#B7BCCD" className="text-xl">おわる</BigButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
