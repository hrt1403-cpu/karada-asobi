import { motion } from 'framer-motion'
import { useStore } from '../session'
import { Icon, IconButton, tapFx } from '../components/ui'
import type { Mode } from '../data/stages'
import { SONGS } from '../lib/songs'

const LEVEL = ['', 'かんたん', 'ふつう', 'むずかしい']

/** Song list for リズム スター: title, difficulty, length and the best score for each song. */
export function SongSelect({ mode }: { mode: Mode }) {
  const { go, save } = useStore()
  return (
    <div className="safe nightPark playlist min-h-[100dvh]">
      <div className="mx-auto max-w-5xl text-white">
        <header className="flex items-center gap-3">
          <IconButton label="もどる" onClick={() => go({ name: 'minis' })}>
            <span className="text-ink">{Icon.back()}</span>
          </IconButton>
          <div>
            <h1 className="text-[30px] font-black leading-none">リズム スター</h1>
            <div className="jp mt-1 font-bold opacity-90">きょくを えらんでね</div>
          </div>
        </header>
        <ol className="mt-6 grid gap-5 pb-8 md:grid-cols-2">
          {SONGS.map((s, i) => {
            const best = (save.club?.players.find(p=>p.tag===save.club?.active)?.best ?? save.miniBest)?.[`rhythm-${s.id}`] ?? 0
            return (
              <motion.li
                key={s.id}
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: i * 0.06 }}
              >
                <button
                  onClick={() => {
                    tapFx()
                    go({ name: 'rhythm', mode, run: Date.now(), song: s.id })
                  }}
                  className="btn3d flex w-full items-center gap-3 rounded-[26px] bg-white/95 p-3 text-left text-ink"
                >
                  <div
                    className="record grid h-16 w-16 shrink-0 place-items-center rounded-full"
                    style={{ background: s.color }}
                  >
                    <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
                      <path
                        d="M15 9 L31 6 V27"
                        stroke="#fff"
                        strokeWidth="3.5"
                        fill="none"
                        strokeLinecap="round"
                      />
                      <path d="M15 9 V30" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
                      <ellipse cx="11" cy="31" rx="5.5" ry="4.2" fill="#fff" />
                      <ellipse cx="27" cy="28" rx="5.5" ry="4.2" fill="#fff" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[21px] font-black leading-tight">{s.title}</div>
                    <div className="truncate text-sm font-bold text-ink/60">{s.titleEn}</div>
                    <div className="mt-1 flex items-center gap-2 text-sm font-black">
                      <span
                        className="rounded-full px-2 py-0.5 text-white"
                        style={{ background: s.level === 1 ? '#22C55E' : s.level === 2 ? '#F59E0B' : '#EF4444' }}
                      >
                        {LEVEL[s.level]}
                      </span>
                      <span className="flex gap-0.5">
                        {[1, 2, 3].map((k) => (
                          <span key={k}>{Icon.star(15, k <= s.level)}</span>
                        ))}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-xs font-bold text-ink/55">ベスト</div>
                    <div className="text-xl font-black tabular-nums">{best}</div>
                  </div>
                </button>
              </motion.li>
            )
          })}
        </ol>
        <p className="jp pb-6 text-center text-sm font-bold text-white/75">
          きょくは すべて この アプリの ために アレンジした えんそうです
        </p>
      </div>
    </div>
  )
}
