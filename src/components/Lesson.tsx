import {useEffect,useRef,useState} from 'react'
import {motion,useReducedMotion} from 'framer-motion'
import {BodyFigure} from './BodyFigure'
import {StickerIcon} from './StickerIcon'
import {MINI_INFO,type MiniId} from '../lib/mini'
import {useStore} from '../App'
import {speak,stopSpeech} from '../lib/speech'
import type {Lang} from '../data/actions'

type Clip=MiniId|'body'|'pair'
const script:Record<Clip,string[]>={
  flight:['ひこうきで ほしを あつめよう！','りょうてを ひろげて からだを かたむけよう','しろい わの なかで ほしを まとう！'],
  reef:['うみの なかで しんじゅを さがそう！','かたてを うごかすと せんすいていも うごくよ','ピンクの しんじゅに タッチ！'],
  body:['ことばを きいて まねっこしよう！','ノーズは はなだよ。はなを さわってね','そのまま すこし まつと せいかい！'],
  mole:['ことばを きいて もぐらを さがそう！','レッドは あか。あかい かんばんは どこかな？','てを のばして あかに タッチ！'],
  keeper:['キーパーに なって ゴールを まもろう！','ボールが とんでくるよ','てを のばして ボールを とめよう！'],
  rhythm:['おんがくに あわせて ほしを とろう！','ほしが わっかに きたら','リズムに あわせて タッチ！'],
  homerun:['ボールを うって ホームラン！','ふたつの わっかが かさなったら','てを よこに すばやく ふろう！'],
  slash:['とんでくる くだものを きろう！','くだものを よく みてね','てを ななめに すばやく ふろう！'],
  bubble:['てで あわを わって あそぼう！','あわに そっと タッチ！','いわれた いろなら てんすうが さんばい！'],
  pair:['ふたりで あわを あつめよう！','ひだりと みぎに わかれて てを あげてね','ぶつからないように あわに タッチ！']
}

// Timed, locally rendered tutorial. The flight and reef clips use the live 3D stage.
export function Lesson({title,onStart}:{title:string;onStart:()=>void}){
  const {save:{settings:s},remote}=useStore()
  const id:Clip=title.includes('ふたり')?'pair':(Object.keys(MINI_INFO) as MiniId[]).find(k=>title.startsWith(MINI_INFO[k].title))??'body'
  const [step,setStep]=useState(0),[run,setRun]=useState(0)
  const start=useRef(onStart)
  start.current=onStart
  const reduce=useReducedMotion()
  const voyage=id==='flight'||id==='reef'
  const text=script[id][step]
  useEffect(()=>{
    if(!text){
      if(remote)start.current()
      return
    }
    let alive=true
    let timer=0
    const wait=new Promise<void>(resolve=>{timer=window.setTimeout(resolve,3000)})
    const narration=Promise.resolve().then(()=>alive ? speak(text,{lang:'ja',volume:s.volume,rate:s.rate,enabled:s.voice,voiceURI:s.jaVoice}):undefined)
    void Promise.all([narration,wait]).then(()=>{if(alive)setStep(i=>i+1)})
    return ()=>{alive=false;clearTimeout(timer);stopSpeech()}
  },[step,run,remote])
  const replay=()=>{setRun(n=>n+1);setStep(0)}
  const demo=id==='body'?'head':id==='pair'?'bubble':id==='rhythm'?'star':id==='homerun'?'ball':MINI_INFO[id].sticker
  const field=id==='keeper'||id==='homerun'
  const swing=id==='homerun'||id==='slash'
  const rise=id==='bubble'||id==='pair'||id==='slash'
  const x=swing?[-75,-75,65,85]:[-45,-45,0,0]
  const y=id==='slash'?[60,60,-50,-55]:[60,60,0,0]
  return <div className={'absolute inset-0 flex flex-col items-center justify-between overflow-y-auto p-3 text-center text-white '+(voyage&&text?'':'bg-gradient-to-b from-[#2e4198] to-[#132154]')}>
    {text && !voyage && <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="dots absolute inset-0 opacity-20"/>
      <div className="absolute -left-[15%] top-[58%] h-[65%] w-[130%] rounded-[50%]" style={{background:field?'repeating-linear-gradient(100deg,#259061 0 32px,#2b9d68 32px 64px)':'linear-gradient(#4367c9,#182c69)'}}/>
      {field&&<div className="absolute left-[15%] top-[46%] h-1/3 w-[70%] rounded-t-3xl border-4 border-white/40"/>}
    </div>}
    {text?<div className="relative flex w-full flex-1 flex-col items-center justify-between">
      <div className="w-full max-w-lg rounded-2xl bg-indigo-950/85 px-4 py-2">
        <div className="flex items-center justify-between text-sm font-black text-yellow-200"><span>▶ おてほん　{step+1} / 3</span><button onClick={()=>setStep(3)}>スキップ ▸▸</button></div>
        <div className="mt-1 flex gap-1">{[0,1,2].map(i=><span key={i} className={'h-1.5 flex-1 rounded-full '+(step>=i?'bg-yellow-300':'bg-white/25')}/>)}</div>
        <p key={step} className="jp mt-2 text-[clamp(18px,3.5vw,26px)] font-black">{text}</p>
      </div>
      <div className={'flex w-full items-center gap-3 '+(voyage?(step===0?'justify-end':'justify-start'):'justify-center')}>
        <div className="flex rounded-3xl bg-white/95 p-2 shadow-lg">
          {[0,...(id==='pair'?[1]:[])].map(n=><motion.div key={n} animate={reduce?{}:id==='flight'?{rotate:[0,-18,0,18,0]}:id==='reef'?{x:[0,12,-10,0],y:[0,-14,12,0]}:swing?{rotate:[-13,-13,16,0]}:{y:[0,-5,0]}}
            transition={{duration:id==='flight'?6:2,repeat:Infinity}}>
            <BodyFigure action={id==='body'?(step?'nose':'idle'):id==='flight'?'armsOut':id==='pair'?'bothHands':step===0 && id!=='reef'?'idle':'rightHand'} size={Math.min(innerWidth*.22,innerHeight*.18,114)}/>
          </motion.div>)}
        </div>
        {!voyage && id!=='body' && <div className="relative grid h-40 w-[42%] max-w-[245px] place-items-center rounded-3xl bg-white/10">
          {id==='mole'&& <strong className="absolute top-2 rounded-full bg-red-500 px-3">RED</strong>}
          {(id==='homerun'||id==='rhythm')&&<motion.div className="absolute h-24 w-24 rounded-full border-4 border-yellow-300" animate={reduce?{}:{scale:[1.35,1,1]}} transition={{duration:2,repeat:Infinity}}/>}
          <div className="absolute h-24 w-24 rounded-full border-2 border-dashed border-white/60"/>
          <motion.div animate={reduce?{}:{y:rise?[65,0,0]:id==='rhythm'?[-65,0,0]:[0,0,0],scale:id==='mole'?[1,1,1]:[.35,1,1]}} transition={{repeat:Infinity,duration:2,times:[0,.65,1]}}>
            {id==='homerun'?<svg width="68" height="68" viewBox="0 0 68 68"><circle cx="34" cy="34" r="32" fill="white" stroke="#e1dffc" strokeWidth="3"/><path d="M14 9Q38 34 14 59M54 9Q30 34 54 59" stroke="#ee394e" strokeDasharray="4 2" strokeWidth="4" fill="none"/></svg>:<StickerIcon id={demo} size={76}/>}
          </motion.div>
          <motion.div className="absolute" animate={reduce?{}:{x,y}} transition={{duration:2,repeat:Infinity,times:[0,.4,.65,1]}}>
            {id==='homerun'?<svg width="68" height="68" viewBox="0 0 68 68"><path d="M10 60L56 12" stroke="#f7b45b" strokeWidth="12" strokeLinecap="round"/><path d="M10 60L25 44" stroke="#633347" strokeWidth="9" strokeLinecap="round"/></svg>:<svg width="44" height="52" viewBox="0 0 44 52"><path d="M10 42L2 25Q1 18 7 21L12 26V8Q15 3 18 8V20V4Q21 0 24 4V20V7Q28 3 30 8V23V13Q34 9 37 14V34Q34 48 24 48Z" fill="#ffdb9b" stroke="#fff" strokeWidth="3"/></svg>}
          </motion.div>
          {step===2&&<motion.strong className="absolute top-1 text-2xl text-yellow-200" animate={{opacity:[0,0,1,1]}} transition={{duration:2,repeat:Infinity}}>★ +</motion.strong>}
        </div>}
      </div>
      <div className="h-1"/>
    </div>:<div className="my-auto max-w-md py-2">
      <h2 className="text-2xl font-black">{title||'からだあそび'}</h2>
      <p className="my-4 text-xl font-bold">まわりに ものが ないか みてね。<br/>すこし はなれて たとう！</p>
      <button className="rounded-full bg-white/20 px-5 py-3 font-black" onClick={replay}>↻ もういちど みる</button>
    </div>}
    <div className="relative w-full max-w-lg rounded-2xl bg-indigo-950/90 p-2">
      <p className="text-sm font-bold">えいぞうは おくらないよ。ほぞんも しないよ。<br/>きょかは おうちの ひとと してね。</p>
      <button className="btn3d mt-2 w-full rounded-2xl bg-tomato py-3 text-xl font-black" onClick={onStart}>カメラを つける</button>
    </div>
  </div>
}
export function Replay({en,ja,lang}:{en:string;ja:string;lang:Lang}){
  const {save:{settings:s}}=useStore()
  return <button className="rounded-2xl bg-white px-3 py-2 text-lg text-ink" onClick={()=>{
    void speak(lang==='en'?en:ja,{lang,volume:s.volume,rate:s.rate,enabled:s.voice,voiceURI:lang==='en'?s.enVoice:s.jaVoice})
  }}>{s.voice?'🔊 ':''}{en} ・ {ja}</button>
}
