import { League } from '../components/League'
import { Replay } from '../components/Lesson'
import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { useStore } from '../session'
import { Confetti } from '../components/Confetti'

import { WordPic } from '../components/MiniShell'
import { StickerIcon } from '../components/StickerIcon'
import { BigButton, Icon } from '../components/ui'
import { STICKERS } from '../data/stickers'

import { MINI_INFO, type MiniResult as R } from '../lib/mini'
import { sfx } from '../lib/sfx'
import { speak } from '../lib/speech'

export function MiniResult({ result: r }: { result: R }) {
  const { go, save, slashOnly } = useStore()
  const s = save.settings
  const info = MINI_INFO[r.game]
  useEffect(() => {
    if (r.outcome === 'out') return
    sfx.fanfare()
    const t = setTimeout(() => {
      if (r.newStickers.length) sfx.sticker()
    }, 1500)
    const en = r.mode === 'en'
    void speak(en ? 'Great job!' : 'よく がんばったね！', {
      lang: en ? 'en' : 'ja',
      volume: s.volume,
      rate: s.rate,
      enabled: s.voice,
      voiceURI: en ? s.enVoice : s.jaVoice,
    })
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="safe nightPark podium relative min-h-[100dvh] overflow-hidden">
      {r.outcome !== 'out' && <Confetti count={44} />}
      <div className="relative mx-auto flex max-w-md flex-col items-center text-center text-white">
        <motion.h1
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 11 }}
          className="mt-2 font-black leading-none"
          style={{ fontSize: 'clamp(38px, 12vw, 58px)', textShadow: '0 5px 0 rgba(0,0,0,.15)' }}
        >
          {r.outcome === 'out'
            ? 'おしい！'
            : r.outcome === 'win'
              ? 'きみの かち！'
              : r.newRecord
                ? 'しんきろく！'
                : 'クリア！'}
        </motion.h1>
        {r.team && (
          <div className="rounded-full bg-indigo-950 px-5 py-2 text-xl font-black text-white">
            🩷 {r.team[0]} ＋ 🩵 {r.team[1]} ＝ {r.score}
          </div>
        )}
        <div className="mt-1 text-lg font-black opacity-95">{info.title}</div>
        <div className="mt-3 flex gap-2">
          {[1, 2, 3].map((k) => (
            <motion.span
              key={k}
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.3 + k * 0.22, type: 'spring' }}
            >
              {Icon.star(52, k <= r.stars)}
            </motion.span>
          ))}
        </div>
        <div className="prize">
          <StickerIcon id={info.sticker} size={100} />
        </div>
        <div className="scoreSheet w-full rounded-[30px] bg-white p-4 text-ink shadow-pop">
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-lg font-black">ポイント</span>
            <span className="text-[44px] font-black tabular-nums text-tomato">+{r.score}</span>
          </div>
          <div className="text-sm font-bold text-ink/70">
            {r.game === 'racer'
              ? `くぐった わ ${r.correct} / ${r.total}`
              : r.game === 'hoops'
                ? `ゴール ${r.correct} / ${r.total}`
                : r.game === 'boxing'
                  ? `パンチ ${r.correct}かい`
                  : r.game === 'daruma'
                    ? `すすんだ きょり ${r.correct} / ${r.total} ほ`
                    : r.game === 'jump'
                      ? `とべた ハードル ${r.correct} / ${r.total}`
                      : r.game === 'slash'
                        ? `きった くだもの ${r.correct}こ`
                        : r.game === 'keeper'
                          ? `セーブ ${r.correct} / ${r.total}`
                          : r.game === 'rhythm'
                            ? `キャッチ ${r.correct} / ${r.total}`
                            : `せいかい ${r.correct} / ${r.total}`}
            ・ベスト {r.best}
          </div>
          <div className="mt-3">
            <League result={r} />
          </div>
          {r.harvest && (
            <div className="mt-3 flex justify-center gap-3 rounded-2xl bg-orange-50 p-3 text-lg font-black text-orange-800">
              <span>さいこう {r.harvest.bestCombo} コンボ</span>
              <span>でかフルーツ {r.harvest.smashed}こ</span>
            </div>
          )}
          {r.newStickers.length > 0 && (
            <div className="mt-3 border-t-2 border-dashed border-ink/10 pt-3">
              <div className="font-black">シール ゲット！</div>
              <div className="mt-2 flex flex-wrap justify-center gap-3">
                {r.newStickers.map((id, i) => (
                  <motion.div
                    key={id}
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: 1.4 + i * 0.25, type: 'spring', stiffness: 300, damping: 10 }}
                  >
                    <StickerIcon id={id} size={70} />
                    <div className="text-sm font-black">{STICKERS.find((x) => x.id === id)?.name}</div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
          {!r.learned.length && ['rhythm', 'homerun', 'keeper'].includes(r.game) && (
            <div className="mt-4 font-black">
              <p>きょうの ことば</p>
              <Replay
                en={r.game === 'rhythm' ? 'Star' : 'Ball'}
                ja={r.game === 'rhythm' ? 'ほし' : 'ボール'}
                lang="en"
              />
              <Replay
                en={r.game === 'rhythm' ? 'Music' : r.game === 'keeper' ? 'Catch' : 'Hit'}
                ja={r.game === 'rhythm' ? 'おんがく' : r.game === 'keeper' ? 'とる' : 'うつ'}
                lang="en"
              />
            </div>
          )}
          {r.learned.length > 0 && (
            <div className="mt-3 border-t-2 border-dashed border-ink/10 pt-3">
              <div className="text-sm font-black text-ink/70">きょう おぼえた ことば</div>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                {r.learned.map((l) => (
                  <span
                    key={l.word.id + l.lang}
                    className="flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[15px] font-black text-white"
                    style={{ background: l.lang === 'en' ? '#3D8BFF' : '#FF5E4D' }}
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-white">
                      <WordPic w={l.word} size={24} />
                    </span>
                    <Replay en={l.word.en} ja={l.word.ja} lang={l.lang} />
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 grid w-full grid-cols-2 gap-3 pb-4">
          <BigButton
            onClick={() =>
              go(
                r.game === 'rhythm'
                  ? { name: 'rhythm', mode: r.mode, run: Date.now(), song: r.song ?? 'starry' }
                  : { name: r.game, ...(r.team ? { duo: true } : {}), mode: r.mode, run: Date.now() },
              )
            }
            color="#ee4169"
            className="text-xl"
          >
            もういちど
          </BigButton>
          <BigButton onClick={() => go({ name: 'minis' })} color="#4e5ace" className="text-xl">
            {slashOnly ? 'タイトルへ' : 'ゲームいちらん'}
          </BigButton>
        </div>
        {r.game === 'rhythm' && (
          <button
            className="rounded-full bg-white/20 px-6 py-3 font-black"
            onClick={() => go({ name: 'songs', mode: r.mode })}
          >
            ほかの きょく
          </button>
        )}
        {!slashOnly && r.newStickers.length > 0 && (
          <button
            className="my-2 rounded-full bg-white/20 px-6 py-3 font-black"
            onClick={() => go({ name: 'stickers' })}
          >
            シールちょう
          </button>
        )}
      </div>
    </div>
  )
}
