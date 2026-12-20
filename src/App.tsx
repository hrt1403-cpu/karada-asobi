import { Arcade } from './arcade/Arcade'
import { VoyageGame } from './screens/VoyageGame'
import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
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
import { MiniSelect } from './screens/MiniSelect'
import { SongSelect } from './screens/SongSelect'
import { MiniResult } from './screens/MiniResult'
import type { MiniResult as MiniRes } from './lib/mini'

import { HandMenu } from './components/HandMenu'
export type Screen =
  | { name: 'home' } | { name: 'modes' } | { name: 'stages'; mode: Mode }
  | { name: 'game'; mode: Mode; stage: number; run: number } | { name: 'clear'; result: GameResult }
  | { name: 'stickers' } | { name: 'settings' }
  | { name: 'minis' } | {name:'kick'|'ski'|'picnic'|'pop';mode:Mode;run:number} | { name:'flight'|'reef'; mode:Mode; run:number } | { name: 'mole'; mode: Mode; run: number } | { name: 'slash'; mode: Mode; run: number } | { name: 'keeper'; mode: Mode; run: number } | { name: 'bubble'; duo?: boolean; mode: Mode; run: number } | { name: 'homerun'; mode: Mode; run: number } | { name: 'rhythm'; mode: Mode; run: number; song: string } | { name: 'songs'; mode: Mode } | { name: 'miniResult'; result: MiniRes }

interface Store {
  aligned:{current:boolean}
  remote:boolean
  setRemote:(v:boolean)=>void
  save: SaveData
  update: (f: (d: SaveData) => SaveData) => void
  go: (s: Screen) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export function App() {
  const aligned=useRef(false)
  const [remote,enableRemote]=useState(false)
  const setRemote=(on:boolean)=>{ aligned.current=false; enableRemote(on) }
  const [save, setSave] = useState<SaveData>(load)
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const update = useCallback((f: (d: SaveData) => SaveData) => {
    setSave(prev => { const next = f(prev); persist(next); return next })
  }, [])
  useEffect(() => { setVolume(save.settings.volume) }, [save.settings.volume])
  const go = useCallback((s: Screen) => { setScreen(s); window.scrollTo(0, 0) }, [])
  const key = 'run' in screen ? `${screen.name}-${screen.mode}-${screen.run}` : screen.name + ('mode' in screen ? screen.mode : '')

  return (
    <Ctx.Provider value={{ save, update, go, remote, setRemote, aligned }}>
      <AnimatePresence mode="wait">
        <motion.div key={key} className="min-h-[100dvh]"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {remote && !('run' in screen) && screen.name!=='settings' && <HandMenu/>}
          {screen.name === 'home' && <Home />}
          {screen.name === 'modes' && <ModeSelect />}
          {screen.name === 'stages' && <StageSelect mode={screen.mode} />}
          {screen.name === 'game' && <Game mode={screen.mode} stage={screen.stage} />}
          {screen.name === 'clear' && <Clear result={screen.result} />}
          {screen.name === 'stickers' && <StickerBook />}
          {screen.name === 'settings' && <Settings />}
          {screen.name === 'minis' && <MiniSelect />}
          {(screen.name==='kick'||screen.name==='ski'||screen.name==='picnic'||screen.name==='pop') && <Arcade id={screen.name} mode={screen.mode}/> }
          {screen.name === 'mole' && <Arcade id="mole" mode={screen.mode} />}
          {screen.name === 'slash' && <Arcade id="slash" mode={screen.mode} />}
          {screen.name === 'keeper' && <Arcade id="keeper" mode={screen.mode} />}
          {(screen.name==='flight'||screen.name==='reef') && <VoyageGame id={screen.name} mode={screen.mode}/>}
          {screen.name === 'bubble' && <Arcade id="bubble" duo={screen.duo} mode={screen.mode} />}
          {screen.name === 'homerun' && <Arcade id="homerun" mode={screen.mode} />}
          {screen.name === 'rhythm' && <Arcade id="rhythm" mode={screen.mode} song={screen.song} />}
          {screen.name === 'songs' && <SongSelect mode={screen.mode} />}
          {screen.name === 'miniResult' && <MiniResult result={screen.result} />}
        </motion.div>
      </AnimatePresence>
    </Ctx.Provider>
  )
}
