import { Hunt } from './hunt/Hunt'
import { PaintBattle } from './paint/PaintBattle'
import { Ctx, useSession } from './session'
import { useState } from 'react'
import { Arcade } from './arcade/Arcade'
import { VoyageGame } from './screens/VoyageGame'
import { AnimatePresence, motion } from 'framer-motion'
import type { Mode } from './data/stages'
import { StickerBook } from './screens/StickerBook'
import { Settings } from './screens/Settings'
import { MiniSelect } from './screens/MiniSelect'
import { SongSelect } from './screens/SongSelect'
import { MiniResult } from './screens/MiniResult'

import { HandMenu } from './components/HandMenu'
export function App() {
  const [mode, setMode] = useState<Mode>('en')
  const { screen, key, store } = useSession()
  const { remote } = store
  return (
    <Ctx.Provider value={store}>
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
          {screen.name === 'hunt' && <Hunt />}
          {screen.name === 'paint' && <PaintBattle />}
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
