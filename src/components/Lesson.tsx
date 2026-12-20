import {motion,useReducedMotion} from 'framer-motion'
import {BodyFigure} from './BodyFigure'
import {MINI_INFO,type MiniId} from '../lib/mini'
import {useStore} from '../App'
import {speak} from '../lib/speech'
import type {Lang} from '../data/actions'

const lessons: Record<MiniId,[string,string,number[],number[]]>={
  mole:['もぐらに タッチ！','🔨',[-50,0,0,0],[0,-28,18,0]],
  keeper:['ボールを とめよう！','🧤',[-65,0,0,-65],[20,0,0,20]],
  rhythm:['ほしに あわせて タッチ！','⭐',[-48,0,48,0],[20,-10,20,-10]],
  homerun:['わっかで びゅん！','⚾',[-80,-80,65,80],[15,15,-12,-15]],
  slash:['てを ふって きろう！','🍉',[-64,64,-64],[28,-28,28]],
  bubble:['あわに タッチ！','🫧',[45,0,0,45],[20,0,-20,20]]
}
export function Lesson({title}:{title:string}){
  const reduce=useReducedMotion()
  const id=(Object.keys(lessons) as MiniId[]).find(k=>title.startsWith(MINI_INFO[k].title))
  if(!id)return <div className="flex items-center justify-center gap-3"><BodyFigure action="nose" size={82}/><strong className="text-xl">まねしてね！</strong></div>
  const [text,icon,x,y]=lessons[id]
  return <div className="rounded-3xl bg-indigo-950/60 py-2">
    <div className="relative grid h-24 place-items-center text-4xl" aria-hidden>
      <motion.span animate={reduce?{}:{scale:[.85,1.25,.85]}} transition={{repeat:Infinity,duration:1.6}}>{icon}</motion.span>
      <motion.span className="absolute" animate={reduce?{}:{x,y}} transition={{repeat:Infinity,duration:1.6}}>✋</motion.span>
    </div>
    <strong className="text-xl text-yellow-200">{text}</strong>
  </div>
}

export function Replay({en,ja,lang}:{en:string;ja:string;lang:Lang}){
  const {save:{settings:s}}=useStore()
  return <button className="rounded-2xl bg-white px-3 py-2 text-lg text-ink" onClick={()=>{
    void speak(lang==='en'?en:ja,{lang,volume:s.volume,rate:s.rate,enabled:s.voice,voiceURI:lang==='en'?s.enVoice:s.jaVoice})
  }}>{s.voice?'🔊 ':''}{en} ・ {ja}</button>
}
