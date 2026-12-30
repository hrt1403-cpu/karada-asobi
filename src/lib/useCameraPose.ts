import { BodyMotion } from './bodyMotion'
import { useTracking } from './useTracking'
import { pointer } from './pointer'
import {jumpLanes,type Jumper} from './jump'
import { pairFrame } from './pair'
import { useAlign } from '../components/Align'
// Shared camera + Pose loop for the mini-games. Gives each frame the child's hands and body in
// SCREEN coordinates (mirrored like the preview), so games can hit-test objects drawn on screen.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Detector } from './poseWorker'
import type { LM } from './detect'
import { camErrorKind, loadPose, openCamera, type CamError } from './vision'

export type CamPhase = 'intro' | 'loading' | 'error' | 'ready'
export interface ScreenHand { id: 'L' | 'R' | '2L' | '2R'; x: number; y: number }
export interface ScreenBody { cx: number; cy: number; S: number; noseY: number | null }
export interface Frame { jumpers?:(Jumper|null)[]; hands: ScreenHand[]; body: ScreenBody | null; now: number; cw: number; ch: number; pts: { x: number; y: number; z?:number; v: number }[] | null }

const MOCK = import.meta.env.DEV && new URLSearchParams(location.search).has('mock')

/**
 * topInset: in game view the camera frame is fitted into the area BELOW the question card.
 * (In camera view the overlay must match the full-screen video.)
 */
export function useCameraPose(facing: 'user' | 'environment', onFrame: (f: Frame) => void, topInset = 0, menu = false, duo=false, posture:'hands'|'shoulders'|'knees'|'jump'='hands',paint=false) {
  const align = useAlign()
  const videoRef = useRef<HTMLVideoElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<CamPhase>('intro')
  const [err, setErr] = useState<CamError | null>(null)
  const [loadPct, setLoadPct] = useState(0)
  const poseRef = useRef<Detector | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const tracking=useTracking(phase==='ready',videoRef,streamRef,poseRef,facing,duo,posture==='hands')
  const cb = useRef(onFrame)
  cb.current = onFrame

  const start = useCallback(async () => {
    setPhase('loading'); setErr(null)
    try {
      const camP = openCamera(facing).catch(e => { if (MOCK) return null; throw e })
      const poseP = MOCK ? Promise.resolve(null) : loadPose((g, t) => setLoadPct(t ? g / t : 0),duo)
      // A permission prompt can outlive a failed model request.
      void poseP.catch(()=>{})
      let stream: MediaStream | null
      try { stream = await camP } catch (e) { setErr((e as { kind?: CamError }).kind ?? camErrorKind(e)); setPhase('error'); return }
      if (!videoRef.current) { stream?.getTracks().forEach(t=>t.stop()); return }
      // Stop the stream on unmount even while the model is still downloading.
      streamRef.current = stream
      try { poseRef.current = await poseP } catch { stream?.getTracks().forEach(t => t.stop()); setErr('model'); setPhase('error'); return }
      if (!videoRef.current) { stream?.getTracks().forEach(t=>t.stop()); return }
      const v = videoRef.current!
      if (stream) { v.srcObject = stream; await v.play().catch(() => {}) }
      setPhase('ready')
    } catch { setErr('unknown'); setPhase('error') }
  }, [facing,duo])

  useEffect(() => () => { streamRef.current?.getTracks().forEach(t => t.stop()) }, [])

  useEffect(() => {
    if (phase !== 'ready') return
    const motion = new BodyMotion()
    let raf = 0, lastVT = -1, nextAt = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const now = performance.now()
      if (now < nextAt) return
      const v = videoRef.current, box = boxRef.current
      if (!box) return
      let poses:LM[][]=[]
      let lm: LM[] | undefined, vw = 480, vh = 640
      if (MOCK) {
        poses=(window as unknown as {__mockPair?:LM[][]}).__mockPair??[]
        lm = (window as unknown as { __mockPose?: LM[] }).__mockPose
      } else {
        if (!v || v.readyState < 2 || !poseRef.current || (!poseRef.current.background && v.currentTime === lastVT)) return
        lastVT = v.currentTime; vw = v.videoWidth; vh = v.videoHeight
        const t0 = performance.now()
        const sample=tracking.read(v,t0)
        if(!sample) return
        poses=sample
        lm=poses[0]
        // read as many camera frames as the device manages (up to 60/s): more samples = smoother, faster hands
        nextAt = now + Math.max(15, (performance.now() - t0) * 1.6)
      }
      const cw = box.clientWidth, ch = box.clientHeight
      const s = lm // raw: the hand tracker does its own adaptive smoothing (no added lag)
      const ah = ch - topInset
      const sc = Math.max(cw / vw, ah / vh), ox = (cw - vw * sc) / 2, oy = topInset + (ah - vh * sc) / 2
      const mirror = facing === 'user'
      align.preview(duo?poses:lm?[lm]:[],mirror,v?.videoHeight?v.videoWidth/v.videoHeight:vw/vh,duo,posture)
      if(posture==='jump'){
        const lanes=jumpLanes(duo?poses:lm?[lm]:[],mirror,duo)
        const ok=lanes.every(Boolean)
        const ready=align.check(lm,mirror,vw/vh,now,ok?'✨ ばっちり！':duo?'ふたりで ひだりと みぎに あしまで うつそう':'あしまで うつしてね')
        cb.current({hands:[],body:null,pts:null,cw,ch,now,jumpers:ready?lanes:undefined})
        return
      }
      if(duo){
        const pair=pairFrame(poses,mirror,cw,ch,topInset,paint?vw/vh:0)
        const ready=align.check(undefined,mirror,vw/vh,now,pair.hint)
        cb.current({jumpers:paint?jumpLanes(poses,mirror,true):undefined,hands:ready?pair.hands:[],body:null,pts:null,cw,ch,now})
        return
      }
      const P = (i: number) => {
        const x = s![i].x * vw * sc + ox
        return { x: mirror ? cw - x : x, y: s![i].y * vh * sc + oy, z: s![i].z === undefined ? undefined : s![i].z! * vw * sc, v: s![i].visibility ?? 1 }
      }
      const hands: ScreenHand[] = []
      const pts = s && s.length >= 29 ? s.map((_, i) => P(i)) : null
      let body: ScreenBody | null = null
      if (s && s.length >= 29) {
        for (const [id, wr] of [['L',15],['R',16]] as const) {
          const point=pointer(s,wr,vw/vh)
          if(!point) continue
          const x=point.x*vw*sc+ox
          hands.push({id,x:mirror?cw-x:x,y:point.y*vh*sc+oy})
        }
        const a = P(11), b = P(12), n = P(0)
        if (a.v >= 0.5 && b.v >= 0.5) body = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, S: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)), noseY: n.v >= 0.5 ? n.y : null }
      }
      // test harness: screen-space hands injected directly
      const mh = MOCK ? (window as unknown as { __mockHands?: ScreenHand[] }).__mockHands : undefined
      if (mh && menu && !align.done) align.skip()
      if(posture!=='hands'){
        const knees=[11,12,23,24,25,26].every(i=>lm?.[i] && (lm[i].visibility??1)>.58 && lm[i].y>0 && lm[i].y<.98 && lm[i].x>0 && lm[i].x<1)
        const hint=!body?'かたを みせてね':posture==='knees'&&!knees?'ひざを みせてね':Math.abs(body.cx/cw-.5)>.17?'まんなかに たってね':'✨ ばっちり！'
        if(!align.check(lm,mirror,vw/vh,now,hint))body=null
      }else if (!mh && !align.check(lm, mirror, vw/vh, now)) hands.length = 0
      cb.current(motion.filter({ hands: mh ?? hands, body: mh && !body ? { cx: cw / 2, cy: ch * 0.45, S: cw * 0.25, noseY: ch * 0.3 } : body, now, cw, ch, pts }))
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase, facing, topInset,posture,duo,paint])

  return { tracking, duo, align, videoRef, boxRef, phase, err, loadPct, start }
}
