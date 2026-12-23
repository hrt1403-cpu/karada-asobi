import assert from 'node:assert/strict'
import { category, publicTag, emptyClub, remember, standings, parseLink, recordBest, valid } from '../src/lib/rank'
import { MINI_INFO, type MiniId } from '../src/lib/mini'
import { SONGS } from '../src/lib/songs'
const player = { name: 12, tag: await publicTag('a'.repeat(32)), secret: 'a'.repeat(32), best: {} }
let club = recordBest({ ...emptyClub, active: player.tag, players: [player] }, 'boxing', 100)
club = recordBest(club, 'boxing', 70)
for (const [tag, score] of [
  ['b', 100],
  ['c', 50],
] as const) {
  const r = parseLink('#match=boxing.11.' + tag.repeat(12) + '.' + score)!
  club = remember(remember(club, r), r)
}
assert.deepEqual(
  standings(club, 'boxing').map((x) => x.rank),
  [1, 1, 3],
)
assert.equal(standings(club, 'jump').length, 0)
assert.equal(parseLink('#match=boxing.999.bbbbbbbbbbbb.1'), null)
assert.equal(parseLink('#match=unknown.1.bbbbbbbbbbbb.1'), null)
const keys = (Object.keys(MINI_INFO) as MiniId[]).map((id) => category(id))
keys.push(category('jump', true), category('bubble', true), ...SONGS.map((s) => category('rhythm', false, s.id)))
assert.equal(new Set(keys).size, 23)
for (const board of keys) assert(valid({ ...player, board, score: 200 }))
console.log('Ranking categories, best, links and ties passed')
