import { StickerIcon } from '../components/StickerIcon'
import { motion } from 'framer-motion'
import { useState } from 'react'
import { useStore } from '../App'
import { Icon, IconButton, tapFx } from '../components/ui'
import type { Mode } from '../data/stages'
import { panorama } from '../arcade/scenery'
import { MINI_INFO, type MiniId } from '../lib/mini'

const LANGS: [Mode, string][] = [['en', 'English'], ['ja', 'にほんご'], ['mix', 'ミックス']]

const badges = {kick:'kick',ski:'ski',picnic:'picnic',pop:'pop',mole:'mole', keeper:'ball', homerun:'bat', bubble:'bubble', rhythm:'note', slash:'watermelon', flight:'flight', reef:'reef'}

export function MiniSelect() {
  const { go, save } = useStore()
  const [mode, setMode] = useState<Mode>('en')
  return (
    <div className="safe min-h-[100dvh] bg-gradient-to-br from-indigo-900 via-[#112957] to-[#08122e]">
      <div className="mx-auto max-w-4xl">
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

        <button onClick={()=>{tapFx();go({name:'bubble',mode,run:Date.now(),duo:true})}} className="btn3d mt-4 w-full rounded-3xl bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-4 text-xl font-black text-white">
          🫧 ふたりで あわ わり
          <span className="block text-sm text-yellow-200">よこむきで なかよく チャレンジ！</span>
        </button>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(Object.keys(MINI_INFO) as MiniId[]).map((id, i) => {
            const info = MINI_INFO[id]
            return (
              <motion.button key={id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.04 }}
                onClick={() => { tapFx(); go(id === 'rhythm' ? { name: 'songs', mode } : { name: id, mode, run: Date.now() }) }}
                className="btn3d relative isolate flex min-h-[164px] items-end overflow-hidden rounded-[28px] border-2 border-white/40 p-4 text-left text-white"
                style={{background: id==='flight'?'linear-gradient(#4caeff,#ffe2bb)':id==='reef'?'linear-gradient(#49efd3,#193475)':panorama(id)+' center / cover'}}>
                <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#081031] via-[#08103188] to-transparent"/>
                <span className="absolute right-3 top-2 -z-10 rotate-12 drop-shadow-lg"><StickerIcon id={badges[id]} size={86}/></span>
                <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-indigo-950/80 px-3 py-1 text-sm font-black text-yellow-200">{Icon.star(18)} ベスト {save.miniBest?.[id] ?? 0}</span>
                <div className="font-black drop-shadow-md">
                  {i<4&&<span className="rounded-full bg-yellow-200 px-2 py-0.5 text-xs text-indigo-950">{i<2?'スポーツ':'かんたん'} ・ {id==='kick'?'ひざ':id==='pop'?'て':'からだ'}</span>}
                  <div className="text-[23px] leading-tight">{info.title}</div>
                  <div className="jp mt-1 text-[15px]">{info.sub}</div>
                </div>
              </motion.button>
            )
          })}
        </div>
        <p className="mt-5 text-center text-sm font-bold text-white/90">スマホを たてかけて、まわりに ものが ないか みてね</p>
      </div>
    </div>
  )
}
