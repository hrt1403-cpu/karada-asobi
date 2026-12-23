import { TrackingNotice } from '../lib/useTracking'
import { useEffect, useRef } from 'react'
import { useStore } from '../session'
import { useCameraPose } from '../lib/useCameraPose'
import { Align } from './Align'

export function HandMenu() {
  const {save,setRemote,aligned} = useStore()
  const ring = useRef<HTMLDivElement>(null)
  const dwell = useRef({target:null as HTMLButtonElement|null, since:0,last:0,locked:false,x:0,y:0})
  const cam = useCameraPose(save.settings.facing, f=>{
    const el = ring.current, d = dwell.current
    if (!el) return
    const hand = f.hands.filter(h=>f.body && h.y<f.body.cy+f.body.S*.65).sort((a,b)=>a.y-b.y)[0]
    if (!hand || !f.body) {
      el.hidden=true
      d.target=null
      return
    }
    const {cx,cy,S}=f.body
    const clamp=(v:number)=>Math.min(.995,Math.max(.005,v))
    const x=clamp(.5+(hand.x-cx)/(S*2.9))*innerWidth
    const y=clamp(.5+(hand.y-cy+S*.45)/(S*2.1))*innerHeight
    const gap=f.now-d.last>180
    d.last=f.now
    d.x=gap?x:d.x+(x-d.x)*.45
    d.y=gap?y:d.y+(y-d.y)*.45
    el.hidden=false
    el.style.transform='translate('+d.x+'px,'+d.y+'px)'
    const edge=d.y<24?-1:d.y>innerHeight-24?1:0
    const scroll=edge && (edge<0?scrollY>0:scrollY+innerHeight<document.documentElement.scrollHeight-1)
    if(scroll) window.scrollBy(0,edge*9)
    const button=scroll?null:document.elementFromPoint(d.x,d.y)?.closest<HTMLButtonElement>('button:enabled:not([data-touch]):not([aria-label*="せってい"])')??null
    if(gap || d.target!==button){
      d.target=button
      d.since=f.now
      d.locked=false
    }
    const progress=button?Math.min(1,(f.now-d.since)/800):0
    el.style.background='conic-gradient(#00dba7 '+progress*360+'deg,#30385e99 0)'
    if(button && progress===1 && !d.locked){
      d.locked=true
      button.click()
    }
  },0,true)
  useEffect(()=>{
    if(aligned.current) cam.align.skip()
    const timer=setTimeout(cam.start,20)
    return ()=>clearTimeout(timer)
  },[])
  useEffect(()=>{if(cam.align.done) aligned.current=true},[cam.align.done,aligned])
  return <>
    <div ref={cam.boxRef} className="pointer-events-none fixed inset-0 z-40">
      <video muted playsInline ref={cam.videoRef} className="absolute inset-0 h-full w-full bg-indigo-950 object-contain" style={{opacity:cam.align.done?0:1,transform:save.settings.facing==='user'?'scaleX(-1)':undefined}}/>
      <div hidden ref={ring} className="absolute -left-7 -top-7 h-14 w-14 rounded-full border-2 border-white p-1.5 shadow-lg"><div className="grid h-full place-items-center rounded-full bg-white text-2xl">✋</div></div>
    </div>
    {cam.phase!=='ready' && <div className="fixed inset-0 z-40 grid place-items-center bg-indigo-950/90 text-xl font-black text-white">{cam.phase==='error'?'カメラを ひらけないよ':'ての じゅんび ちゅう…'}</div>}
    {cam.phase==='ready' && !cam.align.done && <div className="fixed inset-0 z-40 "><Align align={cam.align} skip={cam.align.skip}/></div>}
    {cam.align.done && <TrackingNotice tracking={cam.tracking}/>}
    <button data-touch className="fixed bottom-1 right-2 z-50 rounded-full bg-indigo-950 px-3 py-1 text-sm font-bold text-white" onClick={()=>setRemote(false)}>カメラを とめる</button>
  </>
}
