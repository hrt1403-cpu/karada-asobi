import { motion } from 'framer-motion'
import { useStore } from '../App'
import { StickerIcon } from '../components/StickerIcon'
import { Icon, IconButton, tapFx } from '../components/ui'
import { MODES, STAGES, type Mode } from '../data/stages'

export function StageSelect({ mode }: { mode: Mode }) {
  const { go, save } = useStore()
  const m = MODES.find(x => x.id === mode)!
  const unlocked = save.unlocked[mode]
  return (
    <div className="safe min-h-[100dvh]" style={{ background: m.color }}>
      <div className="mx-auto max-w-xl">
        <header className="flex items-center gap-3 text-white">
          <IconButton label="もどる" onClick={() => go({ name: 'modes' })}><span className="text-ink">{Icon.back()}</span></IconButton>
          <div>
            <div className="text-sm font-black opacity-90">{m.en}</div>
            <h1 className="text-[26px] font-black leading-tight">{m.title}</h1>
          </div>
        </header>
        <ol className="relative mt-6 flex flex-col gap-4 pb-8">
          {STAGES.map((st, i) => {
            const open = st.n <= unlocked
            const stars = save.stars[`${mode}-${st.n}`] ?? 0
            return (
              <motion.li key={st.n} initial={{ x: i % 2 ? 40 : -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.06 }}
                className={i % 2 ? 'self-end w-[88%]' : 'self-start w-[88%]'}>
                <button disabled={!open} onClick={() => { tapFx(); go({ name: 'game', mode, stage: st.n, run: Date.now() }) }}
                  aria-label={`ステージ${st.n} ${st.title}${open ? '' : ' (まだ ひらいていないよ)'}`}
                  className={`btn3d flex w-full items-center gap-3 rounded-[28px] bg-white p-3 text-left ${open ? '' : 'opacity-60'}`}>
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-[22px] text-3xl font-black text-white" style={{ background: open ? st.color : '#B7BCCD' }}>
                    {open ? st.n : <span className="text-white">{Icon.lock()}</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-black text-ink/60">STAGE {st.n}</div>
                    <div className="text-[20px] font-black leading-tight">{st.title}</div>
                    <div className="truncate text-sm font-bold text-ink/70">{st.sub}</div>
                    <div className="mt-1 flex gap-0.5">{[1, 2, 3].map(k => <span key={k}>{Icon.star(20, k <= stars)}</span>)}</div>
                  </div>
                  <StickerIcon id={st.sticker} size={48} locked={!save.stickers.includes(st.sticker)} />
                </button>
              </motion.li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
