import { motion } from 'framer-motion'
import { useStore } from '../App'
import { BodyFigure } from '../components/BodyFigure'
import { Icon, IconButton, tapFx } from '../components/ui'
import { MODES } from '../data/stages'

const SAMPLE = { en: { big: 'Touch your nose!', small: 'はなを さわってね', fig: 'nose' }, ja: { big: 'りょうてを あげてね！', small: '両手を上げて', fig: 'bothHands' }, mix: { big: 'Clap! / たたいて！', small: 'えいご と にほんご', fig: 'clap' } } as const

export function ModeSelect() {
  const { go, save } = useStore()
  return (
    <div className="safe min-h-[100dvh] bg-cream">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center gap-3">
          <IconButton label="もどる" onClick={() => go({ name: 'home' })}><span className="text-ink">{Icon.back()}</span></IconButton>
          <h1 className="text-[32px] font-black leading-none">どれで あそぶ？</h1>
        </header>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {MODES.map((m, i) => {
            const s = SAMPLE[m.id]
            const cleared = save.unlocked[m.id] - 1
            return (
              <motion.button key={m.id} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.07 }}
                onClick={() => { tapFx(); go({ name: 'stages', mode: m.id }) }}
                className="btn3d flex items-center gap-3 overflow-hidden rounded-[30px] p-4 text-left text-white sm:flex-col sm:text-center" style={{ background: m.color }}>
                <div className="shrink-0 rounded-[24px] bg-white p-2"><BodyFigure action={s.fig} size={78} /></div>
                <div className="min-w-0">
                  <div className="text-[22px] font-black leading-tight">{m.title}</div>
                  <div className="mt-1 font-bold opacity-90">{m.desc}</div>
                  <div className="mt-2 inline-block rounded-full bg-white/25 px-3 py-1 text-sm font-black">{s.big}</div>
                  <div className="mt-2 text-sm font-black opacity-90">クリア {Math.min(5, cleared)} / 5</div>
                </div>
              </motion.button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
