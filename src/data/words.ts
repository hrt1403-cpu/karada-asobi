import { DIR_SVG, FRUIT_SVG, SHAPE_SVG } from '../lib/art'

export type Cat = 'color' | 'number' | 'shape' | 'fruit' | 'dir'

export interface Word {
  id: string
  cat: Cat
  en: string
  ja: string // display (kana)
  jaSay: string // for speech
  color?: string
  n?: number
  svg?: string
}

const C = (id: string, en: string, ja: string, color: string): Word => ({ id, cat: 'color', en, ja, jaSay: ja, color })
export const COLORS: Word[] = [
  C('red', 'red', 'あか', '#F23B3B'), C('blue', 'blue', 'あお', '#2F7BFF'), C('yellow', 'yellow', 'きいろ', '#FFD21F'),
  C('green', 'green', 'みどり', '#25B85A'), C('pink', 'pink', 'ピンク', '#FF7EB6'), C('orange', 'orange', 'オレンジ', '#FF8A1F'),
  C('purple', 'purple', 'むらさき', '#8B5CF6'), C('black', 'black', 'くろ', '#2B2B3A'),
]
const NUM_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six']
const NUM_JA = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく']
export const NUMBERS: Word[] = [1, 2, 3, 4, 5, 6].map(n => ({ id: 'n' + n, cat: 'number', en: NUM_EN[n], ja: NUM_JA[n], jaSay: NUM_JA[n], n }))
export const SHAPES: Word[] = [
  { id: 'circle', cat: 'shape', en: 'circle', ja: 'まる', jaSay: '丸', svg: SHAPE_SVG.circle },
  { id: 'triangle', cat: 'shape', en: 'triangle', ja: 'さんかく', jaSay: '三角', svg: SHAPE_SVG.triangle },
  { id: 'square', cat: 'shape', en: 'square', ja: 'しかく', jaSay: '四角', svg: SHAPE_SVG.square },
  { id: 'star', cat: 'shape', en: 'star', ja: 'ほし', jaSay: '星', svg: SHAPE_SVG.star },
  { id: 'heart', cat: 'shape', en: 'heart', ja: 'ハート', jaSay: 'ハート', svg: SHAPE_SVG.heart },
]
const F = (id: string, en: string, ja: string, jaSay = ja): Word => ({ id, cat: 'fruit', en, ja, jaSay, svg: FRUIT_SVG[id] })
/** special fruits in the slash game */
export const SPECIAL_FRUITS: Word[] = [
  { id: 'golden', cat: 'fruit', en: 'gold apple', ja: 'きんの りんご', jaSay: '金の りんご', svg: FRUIT_SVG.golden },
  { id: 'starfruit', cat: 'fruit', en: 'rainbow star', ja: 'にじいろの ほし', jaSay: '虹色の 星', svg: FRUIT_SVG.starfruit },
]
export const FRUITS: Word[] = [
  F('apple', 'apple', 'りんご'), F('banana', 'banana', 'バナナ'), F('grapes', 'grapes', 'ぶどう'), F('strawberry', 'strawberry', 'いちご'),
  F('orange', 'orange', 'オレンジ'), F('peach', 'peach', 'もも', '桃'), F('lemon', 'lemon', 'レモン'), F('watermelon', 'watermelon', 'すいか'),
  F('cherry', 'cherry', 'さくらんぼ'),
]

/** Spoken + shown instruction for the mole game */
export function touchPrompt(w: Word, lang: 'en' | 'ja') {
  if (lang === 'en') {
    const t = w.cat === 'color' ? `Touch ${w.en}!` : w.cat === 'number' ? `Touch number ${w.en}!` : `Touch the ${w.en}!`
    return { show: t, say: t }
  }
  return { show: `「${w.ja}」を タッチ！`, say: `${w.jaSay}を タッチ！` }
}
export function slashPrompt(w: Word, lang: 'en' | 'ja') {
  if (lang === 'en') { const t = `Slash the ${w.en}!`; return { show: t, say: t } }
  return { show: `「${w.ja}」を きって！`, say: `${w.jaSay}を 切って！` }
}
export const wordLabel = (w: Word, lang: 'en' | 'ja') => (lang === 'en' ? w.en : w.ja)

/** directions for the goalkeeper game (the child's own left/right; the screen is a mirror) */
const D = (id: string, en: string, ja: string, jaSay: string): Word => ({ id, cat: 'dir', en, ja, jaSay, svg: DIR_SVG[id] })
export const DIRECTIONS: Word[] = [D('left', 'left', 'ひだり', '左'), D('right', 'right', 'みぎ', '右'), D('up', 'up', 'うえ', '上'), D('down', 'down', 'した', '下'), D('middle', 'middle', 'まんなか', '真ん中')]
