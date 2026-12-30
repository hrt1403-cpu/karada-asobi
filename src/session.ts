import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { category, recordBest } from './lib/rank'
import { load, persist, type SaveData } from './lib/storage'
import { setVolume } from './lib/sfx'
import type { Mode } from './data/stages'
import type { MiniResult as MiniRes } from './lib/mini'
export type Screen =
  | { name: 'home' }
  | { name: 'stickers' }
  | { name: 'settings' }
  | { name: 'minis' }
  | { name: 'racer' | 'hoops' | 'boxing' | 'daruma' | 'kick' | 'ski' | 'picnic' | 'pop'; mode: Mode; run: number }
  | { name: 'flight' | 'reef'; mode: Mode; run: number }
  | { name: 'mole'; mode: Mode; run: number }
  | { name: 'hunt'; mode: Mode; run: number }
  | { name: 'paint'; mode: Mode; run: number }
  | { name: 'slash'; mode: Mode; run: number }
  | { name: 'keeper'; mode: Mode; run: number }
  | { name: 'bubble' | 'jump'; duo?: boolean; mode: Mode; run: number }
  | { name: 'homerun'; mode: Mode; run: number }
  | { name: 'rhythm'; mode: Mode; run: number; song: string }
  | { name: 'songs'; mode: Mode }
  | { name: 'miniResult'; result: MiniRes }

interface Store {
  slashOnly: boolean
  aligned: { current: boolean }
  remote: boolean
  setRemote: (v: boolean) => void
  save: SaveData
  update: (f: (d: SaveData) => SaveData) => void
  go: (s: Screen) => void
}
export const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export function useSession(slashOnly = false) {
  const storageKey = slashOnly ? 'kotoba-slash-v1' : undefined
  const aligned = useRef(false)
  const [remote, enableRemote] = useState(false)
  const setRemote = (on: boolean) => {
    aligned.current = false
    enableRemote(on)
  }
  const [save, setSave] = useState<SaveData>(() => load(storageKey))
  const [screen, setScreen] = useState<Screen>(() =>
    !slashOnly && new URLSearchParams(location.search).get('game') === 'hunt'
      ? { name: 'hunt', mode: 'en', run: Date.now() }
      : !slashOnly && new URLSearchParams(location.search).get('game') === 'paint'
        ? { name: 'paint', mode: 'en', run: Date.now() }
        : { name: 'home' },
  )
  const update = useCallback(
    (f: (d: SaveData) => SaveData) => {
      setSave((prev) => {
        const next = f(prev)
        persist(next, storageKey)
        return next
      })
    },
    [storageKey],
  )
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

  return { screen, key, store: { save, update, go, remote, setRemote, aligned, slashOnly } }
}
