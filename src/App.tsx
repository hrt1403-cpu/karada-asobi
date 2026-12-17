import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Mode } from './data/stages'
import { load, persist, type SaveData } from './lib/storage'
import { setVolume } from './lib/sfx'
import { Home } from './screens/Home'
import { ModeSelect } from './screens/ModeSelect'
import { StageSelect } from './screens/StageSelect'
import { Game, type GameResult } from './screens/Game'
import { Clear } from './screens/Clear'
import { StickerBook } from './screens/StickerBook'
import { Settings } from './screens/Settings'

export type Screen =
  | { name: 'home' } | { name: 'modes' } | { name: 'stages'; mode: Mode }
  | { name: 'game'; mode: Mode; stage: number; run: number } | { name: 'clear'; result: GameResult }
  | { name: 'stickers' } | { name: 'settings' }

interface Store {
  save: SaveData
  update: (f: (d: SaveData) => SaveData) => void
  go: (s: Screen) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export function App() {
  const [save, setSave] = useState<SaveData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const update = useCallback((f: (d: SaveData) => SaveData) => {
    setSave(prev => { const next = f(prev); persist(next); return next })
  }, [])
  useEffect(() => { setVolume(save.settings.volume) }, [save.settings.volume])
  const go = useCallback((s: Screen) => { setScreen(s); window.scrollTo(0, 0) }, [])
  const key = screen.name === 'game' ? `game-${screen.mode}-${screen.stage}-${screen.run}` : screen.name + ('mode' in screen ? screen.mode : '')

  return (
    <Ctx.Provider value={{ save, update, go }}>
      <AnimatePresence mode="wait">
        <motion.div key={key} className="min-h-[100dvh]"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {screen.name === 'home' && <Home />}
          {screen.name === 'modes' && <ModeSelect />}
          {screen.name === 'stages' && <StageSelect mode={screen.mode} />}
          {screen.name === 'game' && <Game mode={screen.mode} stage={screen.stage} />}
          {screen.name === 'clear' && <Clear result={screen.result} />}
          {screen.name === 'stickers' && <StickerBook />}
          {screen.name === 'settings' && <Settings />}
        </motion.div>
      </AnimatePresence>
    </Ctx.Provider>
  )
}
