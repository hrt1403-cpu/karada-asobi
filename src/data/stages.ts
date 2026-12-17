import type { ActionId } from './actions'

export type Mode = 'en' | 'ja' | 'mix'

export interface StageDef {
  n: number
  title: string
  sub: string
  pool: ActionId[]
  questions: number
  color: string
  sticker: string
}

export const STAGES: StageDef[] = [
  { n: 1, title: 'からだの きほん', sub: 'あたま・はな・くち・おなか', pool: ['head', 'nose', 'mouth', 'tummy'], questions: 6, color: '#FF8A3D', sticker: 'head' },
  { n: 2, title: 'かおと からだ', sub: 'みみ・ほっぺ・かた・ひざ', pool: ['ears', 'cheeks', 'shoulders', 'knees'], questions: 6, color: '#22C3A6', sticker: 'bear' },
  { n: 3, title: 'みぎと ひだり', sub: 'みぎて・ひだりて・りょうて', pool: ['rightHand', 'leftHand', 'bothHands'], questions: 6, color: '#3D8BFF', sticker: 'rabbit' },
  { n: 4, title: 'うごきに ちょうせん', sub: 'しゃがむ・かたあし・ひろげる・たたく', pool: ['armsOut', 'clap', 'squat', 'oneLeg'], questions: 6, color: '#8B6CFF', sticker: 'star' },
  {
    n: 5, title: 'ミックス チャレンジ', sub: 'ぜんぶの ことばが でるよ',
    pool: ['head', 'nose', 'mouth', 'tummy', 'ears', 'cheeks', 'shoulders', 'knees', 'rightHand', 'leftHand', 'bothHands', 'armsOut', 'clap', 'squat', 'oneLeg'],
    questions: 8, color: '#FF5E4D', sticker: 'crown',
  },
]

export const MODES: { id: Mode; title: string; en: string; desc: string; color: string }[] = [
  { id: 'en', title: 'えいごで からだあそび', en: 'English', desc: 'えいごを きいて うごこう', color: '#3D8BFF' },
  { id: 'ja', title: 'にほんごで からだあそび', en: 'にほんご', desc: 'にほんごを きいて うごこう', color: '#FF5E4D' },
  { id: 'mix', title: 'ミックス チャレンジ', en: 'Mix', desc: 'えいごと にほんごが まざるよ', color: '#8B6CFF' },
]
