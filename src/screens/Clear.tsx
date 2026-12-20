import { BodyFigure } from '../components/BodyFigure'
import { Replay } from '../components/Lesson'
import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { useStore } from '../App'
import { Confetti } from '../components/Confetti'
import { Mascot } from '../components/Mascot'
import { StickerIcon } from '../components/StickerIcon'
import { BigButton, Icon } from '../components/ui'
import { ACTIONS } from '../data/actions'
import { STAGES } from '../data/stages'
import { STICKERS } from '../data/stickers'
import { sfx } from '../lib/sfx'
import { speak } from '../lib/speech'
import type { GameResult } from './Game'

export function Clear({ result: r }: { result: GameResult }) {
  const { go, save } = useStore()
  const s = save.settings
  useEffect(() => {
    sfx.fanfare()
    const t1 = setTimeout(() => { if (r.newStickers.length) sfx.sticker() }, 1500)
    const say = r.mode === 'en' ? 'Stage clear! Great job!' : 'ステージクリア！ よく がんばったね！'
    void speak(say, { lang: r.mode === 'en' ? 'en' : 'ja', volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: r.mode === 'en' ? s.enVoice : s.jaVoice })
    return () => clearTimeout(t1)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const st = STAGES[r.stage - 1]
  const hasNext = r.stage < 5

  return (
    <div className="safe relative min-h-[100dvh] overflow-hidden" style={{ background: st.color }}>
      <div className="dots absolute inset-0 opacity-40" />
      <Confetti count={48} />
      <div className="relative mx-auto flex max-w-md flex-col items-center text-center text-white">
        <motion.h1 initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 11 }}
          className="mt-2 font-black leading-none" style={{ fontSize: 'clamp(42px, 13vw, 64px)', textShadow: '0 5px 0 rgba(0,0,0,.15)' }}>
          クリア！
        </motion.h1>
        <div className="mt-1 text-lg font-black opacity-95">STAGE {r.stage}・{st.title}</div>
        <div className="mt-3 flex gap-2">
          {[1, 2, 3].map(k => (
            <motion.span key={k} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + k * 0.22, type: 'spring' }}>
              {Icon.star(54, k <= r.stars)}
            </motion.span>
          ))}
        </div>
        <Mascot mood="cheer" size={130} />

        <div className="mt-1 w-full rounded-[30px] bg-white p-4 text-ink shadow-pop">
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-lg font-black">ポイント</span>
            <motion.span initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="text-[44px] font-black tabular-nums text-tomato">+{r.score}</motion.span>
          </div>
          <div className="text-sm font-bold text-ink/70">せいかい {r.correct}・{r.perfect ? 'まちがい なし！' : `もういちど ${r.misses}`}</div>
          {r.newStickers.length > 0 && (
            <div className="mt-3 border-t-2 border-dashed border-ink/10 pt-3">
              <div className="font-black">シール ゲット！</div>
              <div className="mt-2 flex flex-wrap justify-center gap-3">
                {r.newStickers.map((id, i) => (
                  <motion.div key={id} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 1.4 + i * 0.25, type: 'spring', stiffness: 300, damping: 10 }}>
                    <StickerIcon id={id} size={72} />
                    <div className="text-sm font-black">{STICKERS.find(x => x.id === id)?.name}</div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-3 border-t-2 border-dashed border-ink/10 pt-3">
            <div className="text-sm font-black text-ink/70">きょう おぼえた ことば</div>
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {r.learned.map(l => (
                <span key={l.action + l.lang} className="rounded-full px-3 py-1 text-[15px] font-black text-white" style={{ background: l.lang === 'en' ? '#3D8BFF' : '#FF5E4D' }}>
                  <BodyFigure action={l.action} size={40}/><Replay en={ACTIONS[l.action].enWord} ja={ACTIONS[l.action].jaWord} lang={l.lang}/>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid w-full gap-3 pb-4">
          {hasNext && <BigButton onClick={() => go({ name: 'game', mode: r.mode, stage: r.stage + 1, run: Date.now() })} color="#24325F" className="text-2xl">つぎの ステージへ</BigButton>}
          <div className="grid grid-cols-2 gap-3">
            <BigButton onClick={() => go({ name: 'game', mode: r.mode, stage: r.stage, run: Date.now() })} color="rgba(255,255,255,.25)" className="text-xl">もういちど</BigButton>
            <BigButton onClick={() => go({ name: r.newStickers.length ? 'stickers' : 'home' })} color="rgba(255,255,255,.25)" className="text-xl">{r.newStickers.length ? 'シールちょう' : 'ホーム'}</BigButton>
          </div>
        </div>
      </div>
    </div>
  )
}
