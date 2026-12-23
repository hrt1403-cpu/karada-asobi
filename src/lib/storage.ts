import type { ActionId, Lang } from '../data/actions'
import type { Mode } from '../data/stages'

export interface Settings {
  volume: number // 0..1
  voice: boolean
  enVoice: string // voiceURI, '' = auto
  jaVoice: string
  rate: number
  facing: 'user' | 'environment'
  skeleton: boolean
  sensitivity: 'easy' | 'normal'
  /** 'game': 3D game world (camera image hidden); 'camera': show the camera image */
  view: 'game' | 'camera'
}

export interface Mastery { c: number; m: number; last: number }

export interface HistoryEntry { at: number; mode: Mode; stage: number; score: number; correct: number; misses: number }

export interface SaveData {
  club?: import('./rank').Club
  v: 1
  points: number
  stickers: string[]
  newStickers: string[]
  unlocked: Record<Mode, number>
  stars: Record<string, number> // `${mode}-${stage}` -> 1..3
  mastery: Partial<Record<ActionId, Partial<Record<Lang, Mastery>>>>
  plays: number
  bestStreak: number
  history: HistoryEntry[]
  settings: Settings
  miniBest?: Record<string, number>
}

const KEY = 'karada-asobi-v1'

export const defaultSettings: Settings = {
  volume: 0.8, voice: true, enVoice: '', jaVoice: '', rate: 0.9,
  facing: 'user', skeleton: true, sensitivity: 'easy', view: 'game',
}

export function emptySave(): SaveData {
  return {
    v: 1, points: 0, stickers: [], newStickers: [], unlocked: { en: 1, ja: 1, mix: 1 }, stars: {},
    mastery: {}, plays: 0, bestStreak: 0, history: [], settings: { ...defaultSettings }, miniBest: {},
  }
}

export function load(key=KEY): SaveData {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return emptySave()
    const d = JSON.parse(raw)
    const base = emptySave()
    return { ...base, ...d, unlocked: { ...base.unlocked, ...d.unlocked }, settings: { ...base.settings, ...d.settings } }
  } catch {
    return emptySave()
  }
}

export function persist(d: SaveData,key=KEY) {
  try { localStorage.setItem(key, JSON.stringify(d)) } catch { /* storage unavailable: play continues without saving */ }
}

export function masteryScore(m?: Mastery) {
  if (!m) return 0
  return (m.c + 1) / (m.c + m.m * 1.5 + 2)
}
