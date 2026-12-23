import type { Lang } from '../data/actions'
import type { Mode } from '../data/stages'
import type { Word } from '../data/words'
import type { SaveData } from './storage'

export type MiniId = 'racer'|'hoops'|'boxing'|'daruma'|'jump'|'kick'|'ski'|'picnic'|'pop' | 'flight' | 'reef' | 'mole' | 'slash' | 'keeper' | 'rhythm' | 'bubble' | 'homerun'

export interface MiniResult {
  outcome?:'win'|'out';harvest?:{bestCombo:number;smashed:number};team?:number[]; game: MiniId; mode: Mode; song?: string; score: number; correct: number; misses: number; total: number
  learned: { word: Word; lang: Lang }[]; newStickers: string[]; best: number; newRecord: boolean; stars: number
}

export const MINI_INFO: Record<MiniId, { title: string; sub: string; color: string; sticker: string }> = {
  hoops:{title:'ゆうやけ バスケ',sub:'りょうてで シュート！',color:'#ef5025',sticker:'hoops'},
  racer:{title:'ほしぞら レーサー',sub:'からだで ハンドルそうさ！',color:'#5237de',sticker:'racer'},
  boxing:{title:'スター ボクシング',sub:'ひかる ミットに ワンツー！',color:'#6634cb',sticker:'boxing'},
  daruma:{title:'だるまさんが ころんだ',sub:'あしぶみで すすんで ピタッ！',color:'#dd284d',sticker:'daruma'},
  jump:{title:'ぴょんぴょん ハードル',sub:'バーが ひかったら ちいさく ジャンプ！',color:'#1258be',sticker:'jump'},
  kick: {title:'ひざポン サッカー',sub:'ひざを すこし あげて シュート！',color:'#112968',sticker:'kick'},
  ski: {title:'きらきら スキー',sub:'からだを かたむけて ほしを とろう！',color:'#173576',sticker:'ski'},
  picnic: {title:'もぐもぐ キャッチ',sub:'みぎ ひだりに うごいて くだものを あつめよう！',color:'#226047',sticker:'picnic'},
  pop: {title:'ポンポン ふうせん',sub:'すきな ふうせんに さわるだけ！',color:'#702c84',sticker:'pop'},
  flight: {title:'そらの ほしあつめ',sub:'からだを かたむけて ほしの わを くぐろう！',color:'#295bd3',sticker:'flight'},
  reef: {title:'さんごの たからさがし',sub:'てで せんすいていを うごかして しんじゅを あつめよう！',color:'#007c85',sticker:'reef'},
  mole: { title: 'ことば もぐらタッチ', sub: 'いわれた もぐらを タッチ！ いろ・かず・かたち', color: '#22A06B', sticker: 'mole' },
  keeper: { title: 'シュート キーパー', sub: '60びょうで つぎつぎ とんでくる シュートを てで とめよう！', color: '#1F8A4C', sticker: 'ball' },
  rhythm: { title: 'リズム スター', sub: 'おんがくに あわせて とんでくる ほしを キャッチ！', color: '#7C3AED', sticker: 'note' },
  homerun: { title: 'ホームラン', sub: 'くまの ピッチャーの ボールを バットで かっとばせ！', color: '#E23B3B', sticker: 'bat' },
  bubble: { title: 'あわ わり', sub: 'ふわふわ しゃぼんだまを タッチで わろう！ いろの ミッションも', color: '#3D8BFF', sticker: 'bubble' },
  slash: { title: 'ことば スラッシュ', sub: 'コンボを つなげて でかフルーツに ちょうせん！', color: '#FF5E4D', sticker: 'watermelon' },
}

export function langFor(mode: Mode, i: number): Lang {
  return mode === 'mix' ? (i % 2 === 0 ? 'en' : 'ja') : mode
}

export const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
export const pickOther = (list: Word[], not: Word[], n: number) => shuffle(list.filter(w => !not.some(x => x.id === w.id))).slice(0, n)

/** Save a finished mini-game: points, best score, stickers, play count. Returns what was earned. */
export function saveMini(d: SaveData, game: MiniId, score: number, misses: number): { next: SaveData; earned: string[]; best: number; newRecord: boolean } {
  const owned = new Set(d.stickers)
  const earned: string[] = []
  const give = (id: string, c: boolean) => { if (c && !owned.has(id)) { owned.add(id); earned.push(id) } }
  give(MINI_INFO[game].sticker, game!=='daruma'||misses===0)
  give('heart', misses === 0)
  give('flower', d.plays + 1 >= 10)
  give('medal', d.points + score >= 1000)
  const prevBest = d.miniBest?.[game] ?? 0
  const best = Math.max(prevBest, score)
  return {
    earned, best, newRecord: score > prevBest && prevBest > 0,
    next: {
      ...d, points: d.points + score, plays: d.plays + 1,
      stickers: [...owned], newStickers: [...new Set([...d.newStickers, ...earned])],
      miniBest: { ...(d.miniBest ?? {}), [game]: best },
    },
  }
}
