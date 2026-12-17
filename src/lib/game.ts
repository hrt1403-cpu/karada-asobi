import { ACTIONS, type ActionId, type Lang } from '../data/actions'
import { STAGES, type Mode } from '../data/stages'
import { masteryScore, type SaveData } from './storage'

export interface Question { action: ActionId; lang: Lang; retry?: boolean }
export type Level = 'easy' | 'normal' | 'hard'

/** Adaptive difficulty from this mode's recent results. */
export function levelFor(save: SaveData, mode: Mode): Level {
  const recent = save.history.filter(h => h.mode === mode).slice(-3)
  if (recent.length < 2) return 'easy'
  const acc = recent.reduce((a, h) => a + h.correct / Math.max(1, h.correct + h.misses), 0) / recent.length
  return acc >= 0.9 ? 'hard' : acc < 0.6 ? 'easy' : 'normal'
}

function mScore(save: SaveData, a: ActionId, lang: Lang) { return masteryScore(save.mastery[a]?.[lang]) }

function weightedPick(items: ActionId[], w: (a: ActionId) => number, avoid?: ActionId): ActionId {
  const cand = items.length > 1 ? items.filter(a => a !== avoid) : items
  const ws = cand.map(w)
  let r = Math.random() * ws.reduce((x, y) => x + y, 0)
  for (let i = 0; i < cand.length; i++) { r -= ws[i]; if (r <= 0) return cand[i] }
  return cand[cand.length - 1]
}

/**
 * Builds the question list:
 * - stages 1–4: every word once in easy→hard order, then repeats biased toward the child's weakest words
 * - stage 5: weighted random over all words, weakest first
 * - mix mode alternates languages so the same move is heard in both English and Japanese
 */
export function buildQueue(save: SaveData, mode: Mode, stageN: number, level: Level): Question[] {
  const st = STAGES[stageN - 1]
  const total = st.questions + (level === 'hard' ? 2 : 0)
  const langOf = (i: number, a: ActionId, prev: Question[]): Lang => {
    if (mode !== 'mix') return mode
    const before = prev.filter(q => q.action === a)
    if (before.length) return before[before.length - 1].lang === 'en' ? 'ja' : 'en'
    return i % 2 === 0 ? 'en' : 'ja'
  }
  const lang0: Lang = mode === 'ja' ? 'ja' : 'en'
  const weakness = (a: ActionId) => 1.2 - mScore(save, a, lang0)
  const q: Question[] = []
  if (stageN < 5) {
    for (const a of st.pool) q.push({ action: a, lang: langOf(q.length, a, q) })
  }
  while (q.length < total) {
    const a = weightedPick(st.pool, weakness, q[q.length - 1]?.action)
    q.push({ action: a, lang: langOf(q.length, a, q) })
  }
  // legs-needed moves are harder to frame on a phone: keep them out of the very first question
  if (q[0] && ACTIONS[q[0].action].needsLegs) {
    const j = q.findIndex(x => !ACTIONS[x.action].needsLegs)
    if (j > 0) [q[0], q[j]] = [q[j], q[0]]
  }
  return q
}

export function pointsFor(streak: number) {
  return 10 + (streak >= 5 ? 10 : streak >= 3 ? 5 : 0)
}

export const CLEAR_BONUS = 50
export const PERFECT_BONUS = 30

export function starsFor(misses: number) { return misses === 0 ? 3 : misses <= 2 ? 2 : 1 }
