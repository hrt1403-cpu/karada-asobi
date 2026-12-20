import { useRef, useState } from 'react'
import { direction } from '../lib/align'
import type { LM } from '../lib/detect'
import { Mascot } from './Mascot'
import { BodyFigure } from './BodyFigure'

export function useAlign() {
  const [hint,setHint] = useState('まんなかに たってね')
  const [ready,setReady] = useState(false)
  const since = useRef(0), done = useRef(false)
  function check(p: LM[]|undefined, mirror:boolean, aspect:number, now:number, custom?:string) {
    if (done.current) return true
    const msg = custom ?? direction(p,mirror,aspect)
    setHint(msg)
    if (!msg.startsWith('✨')) since.current = 0
    else {
      since.current ||= now
      done.current = now-since.current >= 750
    }
    if (done.current) setReady(true)
    return done.current
  }
  return {hint,check,done:ready,skip:()=>{done.current=true;setReady(true)}}
}

export function Align({hint,skip,handsFree}:{hint:string;skip:()=>void;handsFree?:boolean}) {
  return <div className="absolute inset-0 flex flex-col items-center justify-evenly bg-indigo-950/40 text-center text-white">
    <div className="flex items-center gap-2 rounded-3xl bg-white px-3 py-1 text-ink"><Mascot size={50} mood="think"/><strong className="text-xl" aria-live="polite">{hint}</strong></div>
    <div className="grid place-items-center rounded-[45%] border-4 border-dashed border-white/80 bg-white/20 p-3">{hint.includes('ふたり') && <span className="text-3xl">🩷　🩵</span>}<BodyFigure action={handsFree?'idle':hint.includes('あげて') || hint.startsWith('✨') ? 'bothHands' : 'idle'} size={Math.min(150,innerHeight*.19)}/></div>
    <button className="rounded-full bg-indigo-950/90 px-6 py-3 font-black" onClick={skip}>すぐ はじめる</button>
  </div>
}
