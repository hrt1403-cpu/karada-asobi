import { motion } from 'framer-motion'
import { useState } from 'react'
import { useStore } from '../App'
import { Mascot } from '../components/Mascot'
import { BigButton, Icon, IconButton, tapFx } from '../components/ui'
import { ParentGate } from '../components/ParentGate'
import { MODES } from '../data/stages'
import { BodyFigure } from '../components/BodyFigure'

export function Home() {
  const { save, go, remote, setRemote } = useStore()
  const [gate, setGate] = useState(false)
  return (
    <div className="safe relative min-h-[100dvh] overflow-hidden bg-sun">
      <div className="dots absolute inset-0 opacity-70" />
      {/* soft hills */}
      <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 400 120" preserveAspectRatio="none" style={{ height: '34%' }} aria-hidden="true">
        <path d="M0 60 Q100 10 200 50 T400 40 V120 H0 Z" fill="#FFE08A" />
        <path d="M0 90 Q120 50 240 85 T400 80 V120 H0 Z" fill="#FFF6DF" />
      </svg>

      <div className="relative mx-auto flex min-h-[calc(100dvh-24px)] max-w-xl flex-col">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 font-black shadow-popsm">
            {Icon.star(22)} <span className="tabular-nums text-lg">{save.points}</span>
          </div>
          <div className="flex gap-3">
            <IconButton label="シールちょう" onClick={() => go({ name: 'stickers' })}><span className="text-tomato">{Icon.book()}</span></IconButton>
            <IconButton label="おうちのひと せってい" onClick={() => setGate(true)}><span className="text-ink">{Icon.gear()}</span></IconButton>
          </div>
        </header>

        <div className="mt-4 text-center">
          <motion.h1 initial={{ scale: 0.8, rotate: -3 }} animate={{ scale: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}
            className="inline-block font-black leading-[1.02] text-ink" style={{ fontSize: 'clamp(38px, 11vw, 60px)', textShadow: '0 4px 0 #fff' }}>
            からだで<br /><span className="text-tomato">えいご！</span>
          </motion.h1>
          <p className="mt-2 font-extrabold text-ink/80">うごいて おぼえる ことばの ぼうけん</p>
        </div>

        <div className="relative mx-auto mt-9 flex items-end justify-center gap-1">
          <Mascot mood="cheer" size={150} />
          <div className="-ml-4 mb-1 rounded-[26px] bg-white px-3 py-2 shadow-popsm">
            <BodyFigure action="bothHands" size={76} />
          </div>
          <div className="absolute -top-6 left-1/2 whitespace-nowrap rounded-2xl bg-white px-3 py-1 text-base font-black shadow-popsm">Raise both hands!</div>
        </div>

        {!remote && <div className="mt-3 text-center">
          <button data-touch className="btn3d rounded-full bg-indigo-900 px-6 py-3 text-lg font-black text-white" onClick={()=>{tapFx();setRemote(true)}}>✋ カメラで えらぶ</button>
          <p className="mt-2 text-sm font-bold">てを かざして まってね ・ えいぞうは おくらないよ</p>
        </div>}
        <div className="mt-5 flex flex-col items-center gap-4">
          <BigButton label="あそぶ" onClick={() => go({ name: 'modes' })} color="#FF5E4D" className="w-full max-w-sm text-[34px] py-5 flex items-center justify-center gap-3">
            {Icon.play(34)} あそぶ
          </BigButton>
          <BigButton label="ミニゲーム" onClick={() => go({ name: 'minis' })} color="#22A06B" className="w-full max-w-sm text-[24px] py-3 flex items-center justify-center gap-2">
            {Icon.star(26)} ミニゲーム
          </BigButton>
          <div className="grid w-full max-w-sm grid-cols-3 gap-3">
            {MODES.map(m => (
              <button key={m.id} onClick={() => { tapFx(); go({ name: 'stages', mode: m.id }) }}
                className="btn3d rounded-3xl bg-white px-2 py-3 font-black" style={{ color: m.color }}>
                <div className="text-xl leading-tight">{m.en}</div>
                <div className="text-[13px] text-ink/70">{m.id === 'mix' ? 'ミックス' : m.id === 'en' ? 'えいご' : 'にほんご'}</div>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-auto pt-6 text-center text-[13px] font-bold text-ink/60">カメラの えいぞうは どこにも おくりません・ほぞんしません</p>
      </div>
      {gate && <ParentGate onPass={() => { setGate(false); go({ name: 'settings' }) }} onClose={() => setGate(false)} />}
    </div>
  )
}
