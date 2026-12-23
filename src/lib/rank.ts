import type { MiniId } from './mini'
export const colors = [
  'あか',
  'あお',
  'みどり',
  'もも',
  'きいろ',
  'にじ',
  'そら',
  'ほし',
  'ゆき',
  'うみ',
  'つき',
  'ひかり',
]
export const animals = [
  'うさぎ',
  'パンダ',
  'ねこ',
  'いぬ',
  'くま',
  'とら',
  'りす',
  'イルカ',
  'ペンギン',
  'きつね',
  'コアラ',
  'ライオン',
]
export type Player = { name: number; tag: string; secret: string; best: Record<string, number> }
export type Row = { name: number; tag: string; score: number }
export type Challenge = Row & { board: string }
export type Club = { players: Player[]; active: string; friends: Challenge[] }
export const nickname = (n: number) => colors[Math.floor(n / animals.length)] + animals[n % animals.length]
export function category(game: MiniId, duo = false, song?: string) {
  return game === 'rhythm' ? 'rhythm-' + (song || 'twinkle') : duo ? game + '-duo' : game
}
export const boards =
  /^(boxing|racer|hoops|daruma|jump|kick|ski|picnic|pop|flight|reef|mole|slash|keeper|bubble|homerun|jump-duo|bubble-duo|rhythm-(twinkle|kaeru|jingle|joy|starry))$/
export function valid(r: Challenge) {
  return (
    !!r &&
    typeof r.tag === 'string' &&
    /^[a-f0-9]{12}$/.test(r.tag) &&
    typeof r.board === 'string' &&
    boards.test(r.board) &&
    Number.isInteger(r.name) &&
    r.name >= 0 &&
    r.name < colors.length * animals.length &&
    Number.isSafeInteger(r.score) &&
    r.score >= 0 &&
    r.score <= 100000
  )
}
export function parseLink(hash: string): Challenge | null {
  const parts = hash.match(/^#match=([a-z-]+)\.(\d{1,3})\.([a-f0-9]{12})\.(\d{1,6})$/)
  if (!parts) return null
  const row = { board: parts[1], name: +parts[2], tag: parts[3], score: +parts[4] }
  return valid(row) ? row : null
}
export function remember(club: Club, r: Challenge): Club {
  if (!valid(r) || club.players.some((p) => p.tag === r.tag)) return club
  const same = (v: Challenge) => v.board === r.board && v.tag === r.tag
  if (club.friends.some((v) => same(v) && v.score >= r.score)) return club
  return { ...club, friends: [r, ...club.friends.filter((v) => !same(v))].slice(0, 300) }
}
export function standings(club: Club, board: string) {
  const rows: Row[] = [...club.friends.filter((r) => r.board === board)]
  for (const p of club.players)
    if (p.best[board] != null) rows.push({ name: p.name, tag: p.tag, score: p.best[board] })
  return rows
    .sort((a, b) => b.score - a.score || a.tag.localeCompare(b.tag))
    .map((r, i, a) => ({ ...r, rank: a.findIndex((x) => x.score === r.score) + 1 }))
}
export const emptyClub: Club = { players: [], friends: [], active: '' }
export function recordBest(club: Club, board: string, score: number): Club {
  return {
    ...club,
    players: club.players.map((p) =>
      p.tag !== club.active ? p : { ...p, best: { ...p.best, [board]: Math.max(p.best[board] ?? 0, score) } },
    ),
  }
}

// Only the public tag travels in a challenge link. The random proof stays
// on this browser except when authorizing a publication or its removal.
export async function publicTag(secret: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
  return Array.from(new Uint8Array(bytes).slice(0, 6), (n) => n.toString(16).padStart(2, '0')).join('')
}
