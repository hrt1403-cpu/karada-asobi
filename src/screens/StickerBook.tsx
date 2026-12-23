import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { useStore } from '../session'
import { StickerIcon } from '../components/StickerIcon'
import { Icon, IconButton } from '../components/ui'
import { STICKERS } from '../data/stickers'

export function StickerBook() {
  const { go, save, update } = useStore()
  const fresh = save.newStickers
  // clear the NEW marks once seen
  useEffect(() => {
    if (fresh.length) {
      const t = setTimeout(() => update((d) => ({ ...d, newStickers: [] })), 2500)
      return () => clearTimeout(t)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const album = STICKERS.filter(
    (s) =>
      !['head', 'bear', 'rabbit', 'star', 'crown', 'rainbow', 'rocket', 'sun', 'trophy'].includes(s.id) ||
      save.stickers.includes(s.id),
  )
  const got = album.filter((s) => save.stickers.includes(s.id)).length
  return (
    <div className="safe min-h-[100dvh] nightPark album">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center gap-3 text-white">
          <IconButton label="もどる" onClick={() => go({ name: 'home' })}>
            <span className="text-ink">{Icon.back()}</span>
          </IconButton>
          <div>
            <h1 className="text-[30px] font-black leading-none">シールちょう</h1>
            <div className="mt-1 font-black opacity-90">
              {got} / {album.length} まい
            </div>
          </div>
        </header>
        <div className="mt-5 rounded-[32px] bg-cream p-4 shadow-pop">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {album.map((s, i) => {
              const have = save.stickers.includes(s.id)
              return (
                <motion.div
                  key={s.id}
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className="relative flex flex-col items-center rounded-3xl bg-white p-2 text-center"
                >
                  {fresh.includes(s.id) && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-tomato px-2 text-xs font-black text-white">
                      NEW
                    </span>
                  )}
                  <motion.div
                    animate={fresh.includes(s.id) ? { rotate: [0, -10, 10, 0], scale: [1, 1.15, 1] } : {}}
                    transition={{ duration: 0.8, repeat: 2 }}
                  >
                    <StickerIcon id={s.id} size={76} locked={!have} />
                  </motion.div>
                  <div className="mt-1 text-[15px] font-black">{have ? s.name : '？？？'}</div>
                  {!have && <div className="text-[11px] font-bold leading-tight text-ink/55">{s.how}</div>}
                </motion.div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
