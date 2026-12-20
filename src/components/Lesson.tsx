import { ACTIONS } from '../data/actions'
import { Mascot } from './Mascot'
import { Confetti } from './Confetti'
import { PlayDemo } from '../arcade/PlayDemo'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { BodyFigure } from './BodyFigure'
import { ActionTarget } from './ActionTarget'
import { MINI_INFO, type MiniId } from '../lib/mini'
import { useStore } from '../App'
import { speak, stopSpeech } from '../lib/speech'
import type { Lang } from '../data/actions'

type Clip = MiniId | 'body' | 'pair'
const script: Record<Clip, string[]> = {
  kick: ['ゴールを ねらおう！', 'ひざが みえる ところに たとう', 'かたひざを すこし あげて シュート！'],
  ski: [
    'スキーで ほしを あつめよう！',
    'ほしの ほうに からだを かたむけてね',
    'ほしに かさなると てんすうが はいるよ',
  ],
  picnic: ['くだものを かごに いれよう！', 'からだを ひだり みぎに うごかそう', 'くだものの したで キャッチ！'],
  pop: ['ふうせんを わって あそぼう！', 'てを のばしてね', 'すきな いろに タッチ！'],
  flight: [
    'ひこうきで ほしを あつめよう！',
    'りょうてを ひろげて からだを かたむけよう',
    'しろい わの なかで ほしを まとう！',
  ],
  reef: [
    'うみの なかで しんじゅを さがそう！',
    'かたてを うごかすと せんすいていも うごくよ',
    'ピンクの しんじゅに タッチ！',
  ],
  body: [
    'ことばを きいて まねっこしよう！',
    'ノーズは はなだよ。はなを さわってね',
    'そのまま すこし まつと せいかい！',
  ],
  mole: [
    'ことばを きいて もぐらを さがそう！',
    'レッドは あか。あかい かんばんは どこかな？',
    'てを のばして あかに タッチ！',
  ],
  keeper: ['キーパーに なって ゴールを まもろう！', 'ボールが とんでくるよ', 'てを のばして ボールを とめよう！'],
  rhythm: ['おんがくに あわせて ほしを とろう！', 'ほしが わっかに きたら', 'リズムに あわせて タッチ！'],
  homerun: ['ボールを うって ホームラン！', 'ふたつの わっかが かさなったら', 'てを よこに すばやく ふろう！'],
  slash: [
    'とんでくる くだものを きろう！',
    'くだものを よく みてね',
    'てを ななめに すばやく ふろう！',
    'つづけて きると コンボ！',
    'おおきな くだものは なんども きろう！',
  ],
  bubble: [
    'てで あわを わって あそぼう！',
    'あかい あわを さがそう！',
    'てで タッチ！ あかなら てんすうが さんばい！',
  ],
  pair: [
    'ふたりで あわを あつめよう！',
    'ひだりと みぎに わかれて てを あげてね',
    'ぶつからないように あわに タッチ！',
  ],
}

// Timed, locally rendered tutorial. The flight and reef clips use the live 3D stage.
export function Lesson({ title, onStart }: { title: string; onStart: () => void }) {
  const {
    save: { settings: s },
    remote,
  } = useStore()
  const id: Clip = title.includes('ふたり')
    ? 'pair'
    : ((Object.keys(MINI_INFO) as MiniId[]).find((k) => title.startsWith(MINI_INFO[k].title)) ?? 'body')
  const [step, setStep] = useState(0),
    [run, setRun] = useState(0)
  const start = useRef(onStart)
  start.current = onStart
  const reduce = useReducedMotion()
  const voyage = id === 'flight' || id === 'reef'
  const text = script[id][step]
  useEffect(() => {
    if (!text) {
      if (remote) start.current()
      return
    }
    let alive = true
    let timer = 0
    const wait = new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, 3000)
    })
    const narration = Promise.resolve().then(() =>
      alive
        ? speak(text, { lang: 'ja', volume: s.volume, rate: s.rate, enabled: s.voice, voiceURI: s.jaVoice })
        : undefined,
    )
    void Promise.all([narration, wait]).then(() => {
      if (alive) setStep((i) => i + 1)
    })
    return () => {
      alive = false
      clearTimeout(timer)
      stopSpeech()
    }
  }, [step, run, remote])
  const replay = () => {
    setRun((n) => n + 1)
    setStep(0)
  }
  return (
    <div
      className={
        'absolute inset-0 flex flex-col items-center justify-between overflow-y-auto p-3 text-center text-white ' +
        (voyage && text ? '' : 'bg-gradient-to-b from-[#2e4198] to-[#132154]')
      }
    >
      {text ? (
        <div className="relative flex w-full flex-1 flex-col items-center justify-between">
          <div className="w-full max-w-lg rounded-2xl bg-indigo-950/85 px-4 py-2">
            <div className="flex items-center justify-between text-sm font-black text-yellow-200">
              <span>
                ▶ おてほん　{step + 1} / {script[id].length}
              </span>
              <button onClick={() => setStep(script[id].length)}>スキップ ▸▸</button>
            </div>
            <div className="mt-1 flex gap-1">
              {script[id].map((_, i) => (
                <span
                  key={i}
                  className={'h-1.5 flex-1 rounded-full ' + (step >= i ? 'bg-yellow-300' : 'bg-white/25')}
                />
              ))}
            </div>
            <div className="jp mt-2 grid items-center text-[clamp(18px,3.5vw,26px)] font-black">
              {script[id].map((line, i) => (
                <p
                  key={i}
                  className={'col-start-1 row-start-1 ' + (step === i ? '' : 'invisible')}
                  aria-hidden={step !== i}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
          {voyage ? (
            <div className={'flex w-full ' + (step === 0 ? 'justify-end' : 'justify-start')}>
              <motion.div
                className="rounded-3xl bg-white/95 p-2 shadow-lg"
                animate={
                  reduce
                    ? {}
                    : id === 'flight'
                      ? { rotate: [0, -18, 0, 18, 0] }
                      : { x: [0, 12, -10, 0], y: [0, -14, 12, 0] }
                }
                transition={{ duration: id === 'flight' ? 6 : 2, repeat: Infinity }}
              >
                <BodyFigure
                  action={id === 'flight' ? 'armsOut' : 'rightHand'}
                  size={Math.min(innerWidth * 0.22, innerHeight * 0.18, 114)}
                />
              </motion.div>
            </div>
          ) : id === 'body' ? (
            <BodyDemo step={step} />
          ) : (
            <PlayDemo key={run} id={id === 'pair' ? 'bubble' : id} pair={id === 'pair'} step={step} />
          )}
          <div className="h-1" />
        </div>
      ) : (
        <div className="my-auto max-w-md py-2">
          <h2 className="text-2xl font-black">{title || 'からだあそび'}</h2>
          <p className="my-4 text-xl font-bold">
            まわりに ものが ないか みてね。
            <br />
            すこし はなれて たとう！
          </p>
          <button className="rounded-full bg-white/20 px-5 py-3 font-black" onClick={replay}>
            ↻ もういちど みる
          </button>
        </div>
      )}
      <div className="relative w-full max-w-lg rounded-2xl bg-indigo-950/90 p-2">
        <p className="text-sm font-bold">
          えいぞうは おくらないよ。ほぞんも しないよ。
          <br />
          きょかは おうちの ひとと してね。
        </p>
        <button className="btn3d mt-2 w-full rounded-2xl bg-tomato py-3 text-xl font-black" onClick={onStart}>
          カメラを つける
        </button>
      </div>
    </div>
  )
}
export function Replay({ en, ja, lang }: { en: string; ja: string; lang: Lang }) {
  const {
    save: { settings: s },
  } = useStore()
  return (
    <button
      className="rounded-2xl bg-white px-3 py-2 text-lg text-ink"
      onClick={() => {
        void speak(lang === 'en' ? en : ja, {
          lang,
          volume: s.volume,
          rate: s.rate,
          enabled: s.voice,
          voiceURI: lang === 'en' ? s.enVoice : s.jaVoice,
        })
      }}
    >
      {s.voice ? '🔊 ' : ''}
      {en} ・ {ja}
    </button>
  )
}

function BodyDemo({ step }: { step: number }) {
  const [progress, setProgress] = useState(0)
  const action = ACTIONS.nose
  useEffect(() => {
    if (step !== 2) return
    const start = performance.now()
    let raf = 0
    function advance(now: number) {
      const p = Math.min(1, (now - start) / (action.hold * 1000))
      setProgress(p)
      if (p < 1) raf = requestAnimationFrame(advance)
    }
    raf = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(raf)
  }, [step, action])
  const success = progress === 1
  return (
    <div className="relative my-3 flex w-full max-w-md flex-1 flex-col items-center justify-evenly gap-4 overflow-hidden rounded-3xl bg-[#101736] p-3">
      <div className="rounded-[26px] bg-white px-4 py-3 text-2xl font-black text-ink shadow-pop">
        {action.en.toUpperCase()}
      </div>
      <div className="flex w-full items-center justify-around">
        <Mascot mood={success ? 'cheer' : 'think'} size={90} />
        <ActionTarget action={step ? 'nose' : 'idle'} progress={progress} />
      </div>
      {success && (
        <>
          <Confetti />
          <motion.div
            initial={{ scale: 0.3 }}
            animate={{ scale: 1 }}
            className="rounded-[30px] bg-sun px-7 py-3 text-2xl font-black text-ink shadow-pop"
          >
            {action.enWord} = {action.jaWord}
          </motion.div>
        </>
      )}
    </div>
  )
}
