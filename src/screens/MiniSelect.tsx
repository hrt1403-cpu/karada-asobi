import { HuntArt } from '../hunt/Hunt'
import { PaintArt } from '../paint/PaintBattle'
import { League } from '../components/League'
import { useState } from 'react'
import { useStore } from '../session'
import { ParentGate } from '../components/ParentGate'
import { FruitShow } from '../components/FruitShow'
import { StickerIcon } from '../components/StickerIcon'
import { Icon, tapFx } from '../components/ui'
import { panorama } from '../arcade/scenery'
import { MINI_INFO, type MiniId } from '../lib/mini'
import type { Mode } from '../data/stages'
import './hub.css'

const groups: Record<string, MiniId[]> = {
  すべて: [
    'hoops',
    'racer',
    'boxing',
    'daruma',
    'jump',
    'flight',
    'kick',
    'pop',
    'reef',
    'rhythm',
    'ski',
    'mole',
    'picnic',
    'homerun',
    'bubble',
    'keeper',
    'slash',
  ],
  スポーツ: ['racer', 'hoops', 'boxing', 'jump', 'kick', 'ski', 'homerun', 'keeper'],
  かんたん: ['pop', 'bubble', 'picnic', 'mole'],
  ぼうけん: ['racer', 'daruma', 'flight', 'reef', 'slash', 'rhythm'],
  ふたり: ['jump', 'bubble'],
}
const languages: [Mode, string][] = [
  ['en', 'English'],
  ['ja', 'にほんご'],
  ['mix', 'ミックス'],
]
const covers = Object.fromEntries(
  groups['すべて'].map((id) => [
    id,
    id === 'flight'
      ? 'radial-gradient(ellipse at 25% 100%,#fff 0 25%,transparent 26%),linear-gradient(#3075ed,#70e6ff)'
      : id === 'reef'
        ? 'radial-gradient(circle at 30% 0,#53ffe1,#0077b9 65%,#293990)'
        : panorama(id) + ' center/cover',
  ]),
)
export function MiniSelect({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const { go, save, remote, setRemote } = useStore()
  const [gate, setGate] = useState(false)
  const [group, choose] = useState('すべて')
  const best = save.club?.players.find((p) => p.tag === save.club?.active)?.best
  const pair = group === 'ふたり'
  function play(id: MiniId) {
    tapFx()
    if (id === 'rhythm') go({ name: 'songs', mode })
    else if (id === 'bubble' || id === 'jump') go({ name: id, mode, run: Date.now(), duo: pair })
    else go({ name: id, mode, run: Date.now() })
  }
  return (
    <main className="nightPark safe hub">
      <div className="lobby">
        <header>
          <h1>
            <svg viewBox="0 0 64 64" width="52" aria-hidden>
              <path
                d="M7 46 Q3 22 15 15Q23 10 31 15Q41 10 49 15Q58 18 59 48Q54 60 41 45H23Q10 60 7 46"
                fill="#ffce36"
                stroke="#fff"
                strokeWidth="4"
              />
              <path d="M15 30H29M22 23V37" stroke="#302978" strokeWidth="5" strokeLinecap="round" />
              <circle cx="41" cy="33" r="4" fill="#fc4d78" />
              <circle cx="49" cy="25" r="4" fill="#276af2" />
            </svg>
            <span>
              ミニゲーム<b>パーク</b>
            </span>
          </h1>
          <div className="wallet">
            {Icon.star(24)} {save.points}
          </div>
          <button
            data-touch
            aria-label="カメラで えらぶ"
            aria-pressed={remote}
            onClick={() => {
              tapFx()
              setRemote(!remote)
            }}
          >
            <svg width="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="6" width="20" height="15" rx="4" />
              <circle cx="12" cy="13.5" r="4" />
              <path d="M7 6L9 3H15L17 6" />
            </svg>
            <span>てで えらぶ</span>
          </button>
          <button aria-label="シールちょう" onClick={() => go({ name: 'stickers' })}>
            {Icon.book(23)}
            <span>シールちょう</span>
          </button>
          <button aria-label="おうちのひと せってい" onClick={() => setGate(true)}>
            {Icon.gear(24)}
          </button>
        </header>
        <League />
        <section className="showcase">
          <button className="feature" onClick={() => play('slash')}>
            <FruitShow />
            <span className="featureCopy">
              <em>★ おすすめ</em>
              <strong>ことば スラッシュ</strong>
              <small>くだものを きって コンボを きめよう！</small>
              <b>{Icon.play(23)} あそぶ</b>
            </span>
          </button>
        </section>
        <div className="picker">
          <div className="categories">
            {Object.keys(groups).map((k) => (
              <button
                key={k}
                aria-pressed={group === k}
                onClick={() => {
                  tapFx()
                  choose(k)
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="langs" aria-label="ことば">
            {languages.map(([m, l]) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  tapFx()
                  setMode(m)
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <section className="shelf" aria-label="ゲームいちらん">
          {['すべて', 'ぼうけん', 'かんたん'].includes(group) && (
            <button
              onClick={() => {
                tapFx()
                go({ name: 'hunt', mode, run: Date.now() })
              }}
            >
              <span className="poster">
                <HuntArt />
              </span>
              <span className="caption">
                <strong>おうちハンター</strong>
                {Icon.play(20)}
              </span>
            </button>
          )}
          {(pair || group === 'すべて' || group === 'かんたん') && (
            <button
              onClick={() => {
                tapFx()
                go({ name: 'paint', mode, run: Date.now() })
              }}
            >
              <span className="poster">
                <PaintArt />
                <span className="best">ふたり</span>
              </span>
              <span className="caption">
                <strong>ペイントバトル</strong>
                {Icon.play(20)}
              </span>
            </button>
          )}
          {groups[group].map((id) => {
            const info = MINI_INFO[id]
            return (
              <button key={id} onClick={() => play(id)}>
                <span className="poster" style={{ background: covers[id] }}>
                  <span className="best">
                    {Icon.star(16)}{' '}
                    {best
                      ? id === 'rhythm'
                        ? Math.max(
                            0,
                            ...Object.entries(best)
                              .filter(([key]) => key.startsWith('rhythm-'))
                              .map(([, v]) => v),
                          )
                        : (best[pair ? id + '-duo' : id] ?? 0)
                      : (save.miniBest?.[id] ?? 0)}
                  </span>
                  <span className="toy">
                    <StickerIcon id={info.sticker} size={128} />
                  </span>
                  <span className="sparkles">✦</span>
                </span>
                <span className="caption">
                  <strong>
                    {pair ? (id === 'jump' ? 'ふたりで ハードル' : 'ふたりで あわ わり') : info.title}
                  </strong>
                  {Icon.play(20)}
                </span>
              </button>
            )
          })}
        </section>
        <footer>カメラの えいぞうは おくらないよ。ほぞんも しないよ。</footer>
      </div>
      {gate && (
        <ParentGate
          onPass={() => {
            setGate(false)
            go({ name: 'settings' })
          }}
          onClose={() => setGate(false)}
        />
      )}
    </main>
  )
}
