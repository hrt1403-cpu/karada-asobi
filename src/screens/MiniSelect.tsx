import { StickerIcon } from '../components/StickerIcon'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { useStore } from '../App'
import { Icon, IconButton, tapFx } from '../components/ui'
import type { Mode } from '../data/stages'
import { BALL_SVG, FRUIT_SVG, MOLE_SVG, svgUrl } from '../lib/art'
import { MINI_INFO, type MiniId } from '../lib/mini'

const LANGS: [Mode, string][] = [['en', 'English'], ['ja', 'にほんご'], ['mix', 'ミックス']]

function Art({ id }: { id: MiniId }) {
  if(id==='flight'||id==='reef')return <div className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-3xl" style={{background:id==='flight'?'linear-gradient(#3678f0,#aceaff,#fff3c9)':'linear-gradient(#49efd3,#088bc0,#193475)'}}>
    <span className="absolute left-2 top-1 font-black text-white">✦</span>
    <StickerIcon id={id} size={82}/>
  </div>
  if (id === 'mole') return (
    <div className="relative h-[92px] w-[92px]">
      <div className="absolute left-1/2 top-0 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full border-4 border-ink bg-white"><span className="h-8 w-8 rounded-full bg-[#F23B3B]" /></div>
      <img src={svgUrl(MOLE_SVG)} className="absolute bottom-0 left-1/2 w-16 -translate-x-1/2" alt="" />
    </div>
  )
  if (id === 'rhythm') return (
    <div className="relative grid h-[92px] w-[92px] place-items-center rounded-2xl" style={{ background: 'radial-gradient(circle at 50% 40%, #5B1E8A, #0B0730)' }}>
      <svg viewBox="0 0 100 100" width="70" height="70" aria-hidden="true">
        <path d="M50 8 L61 38 L93 39 L68 58 L77 90 L50 72 L23 90 L32 58 L7 39 L39 38 Z" fill="#FFE14D" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="50" cy="52" r="34" fill="none" stroke="#FF4DD8" strokeWidth="4" strokeDasharray="6 6" />
      </svg>
    </div>
  )
  if (id === 'bubble') return (
    <div className="relative h-[92px] w-[92px] rounded-2xl" style={{ background: 'linear-gradient(#8DD3FF,#E6F7FF)' }}>
      {[[46, 50, 30, '#3D8BFF'], [20, 22, 14, '#FF4DA6'], [74, 20, 12, '#22C55E'], [76, 74, 10, '#FFC83A']].map(([x, y, r, col], i) => (
        <span key={i} className="absolute rounded-full border-[3px]" style={{ left: Number(x) - Number(r), top: Number(y) - Number(r), width: Number(r) * 2, height: Number(r) * 2, borderColor: String(col), background: `radial-gradient(circle at 32% 30%, #fff 0 12%, ${col}33 40%, ${col}66)` }} />
      ))}
    </div>
  )
  if (id === 'homerun') return (
    <div className="relative h-[92px] w-[92px] overflow-hidden rounded-2xl" style={{ background: 'linear-gradient(#5FB0FF 0 55%, #4DBB52 55%)' }}>
      <div className="absolute bottom-0 left-1/2 h-8 w-16 -translate-x-1/2 rounded-t-full bg-[#C98B55]" />
      <div className="absolute left-3 top-12 h-3 w-[70px] origin-left -rotate-[38deg] rounded-full bg-[#D9A066] shadow" />
      <div className="absolute right-3 top-3 h-6 w-6 rounded-full border-2 border-[#E23B3B] bg-white" />
    </div>
  )
  if (id === 'keeper') return (
    <div className="relative h-[92px] w-[92px]">
      <div className="absolute inset-x-1 top-1 h-[70px] rounded-t-lg border-[5px] border-b-0 border-white" style={{ backgroundImage: 'repeating-linear-gradient(45deg,rgba(255,255,255,.35) 0 2px,transparent 2px 10px),repeating-linear-gradient(-45deg,rgba(255,255,255,.35) 0 2px,transparent 2px 10px)' }} />
      <img src={svgUrl(BALL_SVG)} className="absolute bottom-0 left-1/2 w-14 -translate-x-1/2" alt="" />
    </div>
  )
  return (
    <div className="relative h-[92px] w-[92px]">
      <img src={svgUrl(FRUIT_SVG.apple)} className="absolute left-0 top-2 w-14 -rotate-12" alt="" />
      <img src={svgUrl(FRUIT_SVG.banana)} className="absolute bottom-0 right-0 w-14 rotate-12" alt="" />
      <div className="absolute left-2 top-10 h-2 w-24 -rotate-[30deg] rounded-full bg-white shadow" />
    </div>
  )
}

export function MiniSelect() {
  const { go, save } = useStore()
  const [mode, setMode] = useState<Mode>('en')
  return (
    <div className="safe min-h-[100dvh] bg-[#22A06B]">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 text-white">
          <IconButton label="もどる" onClick={() => go({ name: 'home' })}><span className="text-ink">{Icon.back()}</span></IconButton>
          <div>
            <h1 className="text-[30px] font-black leading-none">ミニゲーム</h1>
            <div className="jp mt-1 font-bold opacity-90">からだを うごかして ことばを あつめよう</div>
          </div>
        </header>

        <div className="mt-5 rounded-[26px] bg-white/15 p-2">
          <div className="px-2 pb-1 text-sm font-black text-white">ことば</div>
          <div className="grid grid-cols-3 gap-2">
            {LANGS.map(([m, l]) => (
              <button key={m} onClick={() => { tapFx(); setMode(m) }} aria-pressed={mode === m}
                className={`min-h-[52px] rounded-2xl text-lg font-black ${mode === m ? 'bg-white text-ink shadow-popsm' : 'text-white'}`}>{l}</button>
            ))}
          </div>
        </div>

        <button onClick={()=>{tapFx();go({name:'bubble',mode,run:Date.now(),duo:true})}} className="btn3d mt-4 w-full rounded-3xl bg-indigo-950 px-3 py-4 text-xl font-black text-white">
          🫧 ふたりで あわ わり
          <span className="block text-sm text-yellow-200">よこむきで なかよく チャレンジ！</span>
        </button>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(Object.keys(MINI_INFO) as MiniId[]).map((id, i) => {
            const info = MINI_INFO[id]
            return (
              <motion.button key={id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.08 }}
                onClick={() => { tapFx(); go(id === 'rhythm' ? { name: 'songs', mode } : { name: id, mode, run: Date.now() }) }}
                className="btn3d flex items-center gap-4 rounded-[30px] bg-white p-4 text-left text-ink">
                <div className="grid h-[104px] w-[104px] shrink-0 place-items-center rounded-[24px]" style={{ background: info.color + '22' }}><Art id={id} /></div>
                <div className="min-w-0">
                  <div className="text-[23px] font-black leading-tight" style={{ color: info.color }}>{info.title}</div>
                  <div className="jp mt-1 text-[15px] font-bold text-ink/75">{info.sub}</div>
                  <div className="mt-2 flex items-center gap-1 text-sm font-black text-ink/70">{Icon.star(18)} ベスト {save.miniBest?.[id] ?? 0}</div>
                </div>
              </motion.button>
            )
          })}
        </div>
        <p className="mt-5 text-center text-sm font-bold text-white/90">スマホを たてかけて、てが とどく くらいに はなれて あそんでね</p>
      </div>
    </div>
  )
}
