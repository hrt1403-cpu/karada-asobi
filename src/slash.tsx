import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Ctx, useSession, useStore } from './session'
import { Arcade } from './arcade/Arcade'
import { MiniResult } from './screens/MiniResult'
import { Settings } from './screens/Settings'
import { League } from './components/League'
import { FruitShow } from './components/FruitShow'
import { ParentGate } from './components/ParentGate'
import { Icon, tapFx } from './components/ui'
import type { Mode } from './data/stages'
import './index.css'
import './screens/hub.css'
import './slash.css'

function Title({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const { go, save } = useStore()
  const [gate, show] = useState(false)
  const best = save.club?.players.find((p) => p.tag === save.club?.active)?.best.slash
  return (
    <main className="sliceHome safe">
      <header>
        <span>★ ベスト　{best ?? 0}</span>
        <button aria-label="せってい" onClick={() => show(true)}>
          {Icon.gear(26)}
        </button>
      </header>
      <section>
        <div className="sliceArt">
          <h1>
            ことば<strong>スラッシュ</strong>
          </h1>
          <FruitShow />
        </div>
        <div className="slicePanel">
          <p>てを ふって、くだものを きろう！</p>
          <div className="sliceModes" role="group" aria-label="ことば">
            {(['en', 'ja', 'mix'] as const).map((m, i) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  tapFx()
                  setMode(m)
                }}
              >
                {['えいご', 'にほんご', 'ミックス'][i]}
              </button>
            ))}
          </div>
          <League
            onPlay={() => {
              tapFx()
              go({ name: 'slash', mode, run: Date.now() })
            }}
          />
        </div>
      </section>
      <footer>カメラの えいぞうは ほぞんも そうしんも しません</footer>
      {gate && (
        <ParentGate
          onClose={() => show(false)}
          onPass={() => {
            show(false)
            go({ name: 'settings' })
          }}
        />
      )}
    </main>
  )
}
function SlashApp() {
  const { screen, key, store } = useSession(true)
  const [mode, setMode] = useState<Mode>('en')
  return (
    <Ctx.Provider value={store}>
      {screen.name === 'slash' ? (
        <Arcade key={key} id="slash" mode={screen.mode} />
      ) : screen.name === 'miniResult' && screen.result.game === 'slash' ? (
        <MiniResult result={screen.result} />
      ) : screen.name === 'settings' ? (
        <Settings />
      ) : (
        <Title mode={mode} setMode={setMode} />
      )}
    </Ctx.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<SlashApp />)
