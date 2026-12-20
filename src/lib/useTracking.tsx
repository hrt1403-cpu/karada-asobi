import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react'
import type { Detector } from './poseWorker'
import { openCamera, restartPose } from './vision'

type Status = '' | 'hands' | 'missing' | 'repair' | 'retry' | 'camera'
export function useTracking(active:boolean, video:RefObject<HTMLVideoElement>,
  stream:MutableRefObject<MediaStream|null>, pose:MutableRefObject<Detector|null>,
  facing:'user'|'environment', duo=false, watchHands=false) {
  const [status, setStatus] = useState<Status>('')
  const retry = useRef(()=>{})
  const state = useRef({lost:0, last:0, signature:"", seen:false, repaired:false, busy:false, errors:0})
  const reset = useRef(()=>{})
  useEffect(()=>{
    const v=video.current
    if(!active || !v || !stream.current) return
    let disposed=false, opening=false, blocked=false, attempts=0
    const s=state.current
    let time=v.currentTime, changed=performance.now()
    async function repair(){
      if(s.busy || disposed || opening) return
      s.busy=true
      setStatus('repair')
      const old=pose.current
      pose.current=null
      try {
        const next=await restartPose(old,duo)
        if(disposed) return
        pose.current=next
        s.repaired=true
        s.errors=0
        s.lost=performance.now()
        s.signature=''
        setStatus('missing')
      } catch {
        if(!disposed) setStatus('retry')
      } finally { s.busy=false }
    }
    reset.current=repair
    const reopen=async()=>{
      if(opening || disposed || document.hidden || blocked) return
      opening=true
      attempts++
      setStatus('camera')
      stream.current?.getTracks().forEach(t=>t.stop())
      try {
        const next=await openCamera(facing)
        if(disposed || document.hidden){next.getTracks().forEach(t=>t.stop());return}
        stream.current=next
        v.srcObject=next
        changed=performance.now()
        time=v.currentTime
        void v.play().catch(()=>{})
      } catch {
        blocked=true
      } finally {opening=false}
    }
    const tick=()=>{
      if(disposed || document.hidden || opening || blocked) return
      const track=stream.current?.getVideoTracks()[0]
      const now=performance.now()
      if(track?.readyState==='live' && !track.muted){
        if(v.paused) void v.play().catch(()=>{})
        if(v.readyState>=2 && v.currentTime!==time){
          time=v.currentTime
          changed=now
          attempts=0
          setStatus(prev=>prev==='camera'?(pose.current?'':'retry'):prev)
          return
        }
        if(now-changed<2600) return
      } else if(track?.muted && track.readyState==='live' && now-changed<2600) return
      if(attempts>=2){blocked=true;setStatus('camera');return}
      void reopen()
    }
    retry.current=()=>{
      if(blocked || !stream.current?.active || v.paused || performance.now()-changed>=2600){
        attempts=0;blocked=false
        void reopen()
      } else void repair()
    }
    const resume=()=>{changed=performance.now();tick()}
    const timer=setInterval(tick,500)
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('pageshow',resume)
    return ()=>{
      disposed=true
      clearInterval(timer)
      document.removeEventListener('visibilitychange',resume)
      window.removeEventListener('pageshow',resume)
    }
  },[active,duo,facing,video,stream,pose])

  function read(v:HTMLVideoElement,now:number){
    const s=state.current
    if(!pose.current || s.busy || document.hidden) return []
    try {
      const sample=pose.current.detectForVideo(v,now)
      if(!sample) return null
      const poses=sample.landmarks
      const visible=poses.filter(p=>p.length>=29 && [0,11,12].some(i=>(p[i].visibility??1)>.4))
      // Exact repetitions across several fresh video frames indicate a stuck result.
      // A still player normally has small variations in the raw, unsmoothed landmarks.
      const signature=visible.map(p=>[0,11,12,15,16,19,20].map(i=>p[i].x+','+p[i].y).join(';')).join('|')
      if(signature!==s.signature){
        s.last=now
        s.signature=signature
      }
      const frozen=!!signature && now-s.last>900
      const handsMissing=watchHands && !visible.some(p=>[15,16].some(i=>
        (p[i].visibility??1)>.2 && p[i].x>=0 && p[i].x<=1 && p[i].y>=0 && p[i].y<=1))
      if(visible.length && !frozen && !handsMissing){
        if(s.lost || s.errors || !s.seen) setStatus('')
        if(!s.lost && now===s.last) s.repaired=false
        s.seen=true
        s.lost=0
      } else {
        s.lost ||= now
        if(now-s.lost>1200) setStatus(frozen?'retry':visible.length?'hands':'missing')
        // Only one automatic restart per loss. Lowered hands alone are not a fault.
        if(s.seen && !s.repaired && (frozen || (!visible.length && now-s.lost>3600))) reset.current()
      }
      s.errors=0
      return frozen?[]:poses
    } catch {
      if(++s.errors===3){
        if(!s.repaired) reset.current()
        else setStatus('retry')
      }
      return []
    }
  }
  return {read,status,retry:()=>retry.current()}
}

export function TrackingNotice({tracking}:{tracking:ReturnType<typeof useTracking>}){
  const {status,retry}=tracking
  if(!status) return null
  return <div role="status" className="absolute inset-x-0 top-[18%] z-50 mx-auto w-fit max-w-[92%] rounded-2xl bg-indigo-950/95 px-4 py-2 text-center font-bold text-white">
    {status==='hands'?'てを みせてね':status==='repair'?'うごきを もういちど みているよ…':status==='missing'?'かおと かたを みせてね':status==='camera'?'カメラを つなぎなおすよ':'うごきが みえないよ'}
    {status!=='repair' && <button data-touch onClick={retry} className="ml-2 rounded-full bg-white px-3 py-2 text-ink">もういちど みる</button>}
  </div>
}
