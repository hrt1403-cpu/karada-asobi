import { category, recordBest } from './lib/rank'
import { Arcade } from './arcade/Arcade'
import { VoyageGame } from './screens/VoyageGame'
import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Mode } from './data/stages'
import { load, persist, type SaveData } from './lib/storage'
import { setVolume } from './lib/sfx'
import { StickerBook } from './screens/StickerBook'
import { Settings } from './screens/Settings'
import { MiniSelect } from './screens/MiniSelect'
import { SongSelect } from './screens/SongSelect'
import { MiniResult } from './screens/MiniResult'
import type { MiniResult as MiniRes } from './lib/mini'

import { HandMenu } from './components/HandMenu'
export type Screen =
  | { name: 'home' }
  | { name: 'stickers' }
  | { name: 'settings' }
  | { name: 'minis' }
  | { name: 'racer' | 'hoops' | 'boxing' | 'daruma' | 'kick' | 'ski' | 'picnic' | 'pop'; mode: Mode; run: number }
  | { name: 'flight' | 'reef'; mode: Mode; run: number }
  | { name: 'mole'; mode: Mode; run: number }
  | { name: 'slash'; mode: Mode; run: number }
  | { name: 'keeper'; mode: Mode; run: number }
  | { name: 'bubble' | 'jump'; duo?: boolean; mode: Mode; run: number }
  | { name: 'homerun'; mode: Mode; run: number }
  | { name: 'rhythm'; mode: Mode; run: number; song: string }
  | { name: 'songs'; mode: Mode }
  | { name: 'miniResult'; result: MiniRes }

interface Store {
  aligned: { current: boolean }
  remote: boolean
  setRemote: (v: boolean) => void
  save: SaveData
  update: (f: (d: SaveData) => SaveData) => void
  go: (s: Screen) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export function App() {
  const [mode, setMode] = useState<Mode>('en')
  const aligned = useRef(false)
  const [remote, enableRemote] = useState(false)
  const setRemote = (on: boolean) => {
    aligned.current = false
    enableRemote(on)
  }
  const [save, setSave] = useState<SaveData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const update = useCallback((f: (d: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = f(prev)
      persist(next)
      return next
    })
  }, [])
  useEffect(() => {
    setVolume(save.settings.volume)
  }, [save.settings.volume])
  const go = useCallback(
    (s: Screen) => {
      if (s.name === 'miniResult') {
        const r = s.result
        const board = category(r.game, !!r.team, r.song)
        const previous = save.club?.players.find((p) => p.tag === save.club?.active)?.best[board] ?? 0
        if (save.club)
          s = {
            ...s,
            result: { ...r, best: Math.max(previous, r.score), newRecord: previous > 0 && r.score > previous },
          }
        update((d) => (d.club ? { ...d, club: recordBest(d.club, board, r.score) } : d))
      }
      setScreen(s)
      window.scrollTo(0, 0)
    },
    [update, save.club],
  )
  const key =
    'run' in screen
      ? `${screen.name}-${screen.mode}-${screen.run}`
      : screen.name + ('mode' in screen ? screen.mode : '')

  return (
    <Ctx.Provider value={{ save, update, go, remote, setRemote, aligned }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          className="min-h-[100dvh]"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {remote && !('run' in screen) && screen.name !== 'settings' && <HandMenu />}
          {screen.name === 'stickers' && <StickerBook />}
          {screen.name === 'settings' && <Settings />}
          {(screen.name === 'home' || screen.name === 'minis') && <MiniSelect mode={mode} setMode={setMode} />}
          {(screen.name === 'hoops' ||
            screen.name === 'racer' ||
            screen.name === 'boxing' ||
            screen.name === 'daruma' ||
            screen.name === 'kick' ||
            screen.name === 'ski' ||
            screen.name === 'picnic' ||
            screen.name === 'pop') && <Arcade id={screen.name} mode={screen.mode} />}
          {screen.name === 'mole' && <Arcade id="mole" mode={screen.mode} />}
          {screen.name === 'slash' && <Arcade id="slash" mode={screen.mode} />}
          {screen.name === 'keeper' && <Arcade id="keeper" mode={screen.mode} />}
          {(screen.name === 'flight' || screen.name === 'reef') && (
            <VoyageGame id={screen.name} mode={screen.mode} />
          )}
          {(screen.name === 'bubble' || screen.name === 'jump') && (
            <Arcade id={screen.name} duo={screen.duo} mode={screen.mode} />
          )}
          {screen.name === 'homerun' && <Arcade id="homerun" mode={screen.mode} />}
          {screen.name === 'rhythm' && <Arcade id="rhythm" mode={screen.mode} song={screen.song} />}
          {screen.name === 'songs' && <SongSelect mode={screen.mode} />}
          {screen.name === 'miniResult' && <MiniResult result={screen.result} />}
        </motion.div>
      </AnimatePresence>
    </Ctx.Provider>
  )
}
