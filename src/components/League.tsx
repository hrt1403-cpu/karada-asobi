import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../session'
import {
  publicTag,
  animals,
  colors,
  category,
  emptyClub,
  nickname,
  parseLink,
  remember,
  standings,
  type Row,
  type Player,
} from '../lib/rank'
import { MINI_INFO, type MiniId, type MiniResult } from '../lib/mini'
import { SONGS } from '../lib/songs'
import { ParentGate } from './ParentGate'
import './league.css'

const games = (Object.keys(MINI_INFO) as MiniId[]).flatMap((id) => {
  const title = MINI_INFO[id].title
  if (id === 'rhythm') return SONGS.map((s) => ({ key: category(id, false, s.id), title: title + '・' + s.title }))
  const list = [{ key: id as string, title }]
  if (id === 'jump' || id === 'bubble') list.push({ key: category(id, true), title: title + '・ふたり' })
  return list
})
const endpoint =
  import.meta.env.VITE_RANK_ORIGIN ||
  (location.hostname.endsWith('.github.io') || import.meta.env.DEV ? '' : location.origin)
type Standing = Row & { rank: number }
type Table = { rows: Standing[]; mine: Standing | null }
const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
const label = (r: Row | Player) => nickname(r.name) + ' #' + r.tag.slice(-4).toUpperCase()

export function League({ result, onPlay }: { result?: MiniResult; onPlay?: () => void }) {
  const { save, update, go, slashOnly } = useStore()
  const inviteFromLocation = () => {
    const link = parseLink(location.hash)
    return slashOnly && link?.board !== 'slash' ? null : link
  }
  const club = save.club ?? emptyClub
  const me = club.players.find((p) => p.tag === club.active)
  const [invite, setInvite] = useState(() => (result ? null : inviteFromLocation()))
  const [next, afterName] = useState<'play' | 'board' | 'closed'>('closed')
  const [screen, show] = useState<'name' | 'board' | 'closed'>(
    !me && (!onPlay || invite) ? 'name' : invite ? 'board' : 'closed',
  )
  const [name, choose] = useState(() => Math.floor(Math.random() * colors.length * animals.length))
  const [board, select] = useState(
    result
      ? category(result.game, !!result.team, result.song)
      : (invite?.board ?? (slashOnly ? 'slash' : 'boxing')),
  )
  const [online, toggle] = useState(!!endpoint && !invite)
  const [action, setAction] = useState<'share' | 'post' | 'delete' | null>(null)
  const [passed, allow] = useState(false)
  const [message, notify] = useState('')
  const [table, setTable] = useState<Table | null>(null)
  const [status, setStatus] = useState('')
  const [retry, reload] = useState(0)
  const title = games.find((g) => g.key === board)!.title
  const score = me?.best[board]
  const local = standings(club, board)
  const rows = online ? (table?.rows ?? []) : local
  const mine = online ? table?.mine : local.find((row) => row.tag === me?.tag)
  useEffect(() => {
    function incoming() {
      const r = inviteFromLocation()
      if (r) {
        setInvite(r)
        select(r.board)
        toggle(false)
        show(me ? 'board' : 'name')
      }
    }
    window.addEventListener('hashchange', incoming)
    return () => window.removeEventListener('hashchange', incoming)
  }, [me])
  useEffect(() => {
    if (!invite) return
    update((d) => ({ ...d, club: remember(d.club ?? emptyClub, invite) }))
    history.replaceState(null, '', location.pathname + location.search)
  }, [invite, update])
  useEffect(() => {
    if (screen === 'closed') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [screen])
  function activate(p: Player) {
    update((d) => {
      const c = d.club ?? emptyClub
      return {
        ...d,
        club: {
          ...c,
          active: p.tag,
          players: c.players.some((v) => v.tag === p.tag) ? c.players : [...c.players, p],
        },
      }
    })
    show(invite || next === 'board' ? 'board' : 'closed')
    if (!invite && next === 'play') onPlay?.()
    afterName('closed')
  }
  async function add() {
    const existing = club.players.find((p) => p.name === name)
    if (existing) return activate(existing)
    const secret = randomId()
    activate({ name, secret, tag: await publicTag(secret), best: {} })
  }
  function launch() {
    const [game, sub] = board.split('-') as [MiniId, string]
    const mode = result?.mode ?? 'en',
      run = Date.now()
    if (game === 'rhythm') go({ name: game, song: sub, mode, run })
    else if (game === 'jump' || game === 'bubble') go({ name: game, duo: sub === 'duo', mode, run })
    else go({ name: game, mode, run })
  }
  async function request(method: string, signal?: AbortSignal): Promise<Table> {
    const res = await fetch(endpoint + '/api/rank/' + board + '?tag=' + me!.tag, {
      method,
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      ...(method === 'GET'
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: me!.name, secret: me!.secret, score: score ?? 0 }),
          }),
    })
    if (!res.ok) throw Error()
    return res.json()
  }
  useEffect(() => {
    setTable(null)
    notify('')
    if (!me || screen !== 'board' || !online) return
    const ctrl = new AbortController()
    setStatus('よみこみちゅう…')
    const timeout = setTimeout(() => ctrl.abort(), 9000)
    let live = true
    request('GET', ctrl.signal)
      .then((data) => {
        if (live) {
          setTable(data)
          setStatus('')
        }
      })
      .catch(() => {
        if (live) setStatus('つながらなかったよ。もういちど ためしてね')
      })
    return () => {
      live = false
      clearTimeout(timeout)
      ctrl.abort()
    }
  }, [online, board, screen, me?.tag, retry])
  const [busy, setBusy] = useState(false)
  async function confirm() {
    if (!me) return
    setBusy(true)
    try {
      if (action === 'share') {
        const url =
          location.origin + location.pathname + '#match=' + board + '.' + me.name + '.' + me.tag + '.' + score
        const text = title + 'で ' + score + 'ポイント！ きみも ちょうせん！'
        if (navigator.share) {
          await navigator.share({ title: slashOnly ? 'ことばスラッシュ' : 'ミニゲームパーク', text, url })
          notify('')
        } else {
          await navigator.clipboard.writeText(url)
          notify('リンクを コピーしたよ！')
        }
      } else {
        const data = await request(action === 'post' ? 'POST' : 'DELETE', AbortSignal.timeout(10000))
        setTable(data)
        notify(action === 'post' ? 'きろくを のせたよ！' : 'こうかいを やめたよ')
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') notify('できなかったよ。もういちど ためしてね')
    } finally {
      setBusy(false)
      cancel()
    }
  }
  function cancel() {
    setAction(null)
    allow(false)
  }
  const close = () => {
    if (result) select(category(result.game, !!result.team, result.song))
    setInvite(null)
    show('closed')
  }
  return (
    <>
      {onPlay && (
        <button
          className="sliceGo"
          onClick={() => {
            if (me) onPlay()
            else {
              afterName('play')
              show('name')
            }
          }}
        >
          ▶ あそぶ
        </button>
      )}
      <div className="leagueBar">
        {!result && <button onClick={() => show('name')}>⭐ {me ? nickname(me.name) : 'なまえ'} ▾</button>}
        <button
          onClick={() => {
            if (me) show('board')
            else {
              afterName('board')
              show('name')
            }
          }}
        >
          🏆 {result ? 'このゲームの ' : ''}ランキング{result && mine ? ' ・ ' + mine.rank + 'い' : ''}
        </button>
      </div>
      {screen !== 'closed' &&
        createPortal(
          <div className="leagueShade">
            <div
              className="leagueCard"
              role="dialog"
              aria-modal="true"
              aria-label={screen === 'name' ? 'なまえを えらぼう' : 'ランキング'}
            >
              {(me || onPlay) && (
                <button
                  className="leagueX"
                  disabled={busy}
                  onClick={() => {
                    afterName('closed')
                    close()
                  }}
                  aria-label="とじる"
                >
                  ×
                </button>
              )}
              {screen === 'name' ? (
                <>
                  <h2>⭐ なまえを えらぼう</h2>
                  <p>ほんみょうは つかわずに あそべるよ</p>
                  {club.players.map((p) => (
                    <button className="leaguePlayer" key={p.tag} onClick={() => activate(p)}>
                      {p.tag === me?.tag ? '✓ ' : ''}
                      {label(p)}
                    </button>
                  ))}
                  <div className="leagueHero">
                    {nickname(name)}{' '}
                    <button
                      aria-label="おまかせ"
                      onClick={() =>
                        choose(
                          (name + 1 + Math.floor(Math.random() * (animals.length * colors.length - 1))) %
                            (animals.length * colors.length),
                        )
                      }
                    >
                      🎲
                    </button>
                  </div>
                  <div className="leaguePick">
                    <select
                      aria-label="いろ"
                      value={Math.floor(name / animals.length)}
                      onChange={(e) => choose(+e.target.value * animals.length + (name % animals.length))}
                    >
                      {colors.map((s, i) => (
                        <option key={s} value={i}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="どうぶつ"
                      value={name % animals.length}
                      onChange={(e) => choose(name - (name % animals.length) + Number(e.target.value))}
                    >
                      {animals.map((s, i) => (
                        <option key={s} value={i}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button className="leagueMain" onClick={add}>
                    この なまえで あそぶ
                  </button>
                  <p>きろくは このきかいに ほぞん。こうかいは おうちのひとと。</p>
                </>
              ) : (
                <>
                  <h2>🏆 ランキング</h2>
                  {slashOnly ? (
                    <p>ことば スラッシュ</p>
                  ) : (
                    <select
                      aria-label="きょうぎ"
                      value={board}
                      onChange={(e) => {
                        setTable(null)
                        select(e.target.value)
                      }}
                    >
                      {games.map((g) => (
                        <option key={g.key} value={g.key}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  )}
                  {endpoint && (
                    <div className="leaguePick">
                      {['みんな', 'ともだち'].map((s, i) => (
                        <button key={s} aria-pressed={online === !i} onClick={() => toggle(!i)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  <p>
                    {online
                      ? 'ベスト30 ・ おなじ てんは おなじ じゅんい'
                      : 'このきかい と ひらいた SNSリンクの きろく'}
                  </p>
                  {online && status ? (
                    <p role="status">{status}</p>
                  ) : rows.length === 0 ? (
                    <div className="leagueHero">さいしょの きろくに ちょうせん！</div>
                  ) : (
                    <ol>
                      {[...rows, ...(mine && !rows.some((v) => v.tag === mine.tag) ? [mine] : [])].map((r) => (
                        <li key={r.tag} data-mine={r.tag === me?.tag}>
                          <b>{['', '🥇', '🥈', '🥉'][r.rank] || r.rank + 'い'}</b>
                          <span>
                            {nickname(r.name)} <small>#{r.tag.slice(-4).toUpperCase()}</small>
                          </span>
                          <strong>{r.score}</strong>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p>
                    {me && label(me)} ・ じぶんの ベスト {score ?? '—'}
                  </p>
                  <button className="leagueMain" onClick={launch}>
                    このゲームで あそぶ
                  </button>
                  <div className="leaguePick">
                    {score != null && (
                      <button data-touch onClick={() => setAction('share')}>
                        SNSで ちょうせん
                      </button>
                    )}
                    {online && table && score != null && score > (mine?.score ?? -1) && (
                      <button data-touch onClick={() => setAction('post')}>
                        みんなに のせる
                      </button>
                    )}
                    {online && mine && (
                      <button data-touch onClick={() => setAction('delete')}>
                        こうかいを やめる
                      </button>
                    )}
                    {online && <button onClick={() => reload((v) => v + 1)}>こうしん</button>}
                  </div>
                  <p role="status">{message}</p>
                </>
              )}
            </div>
            {action &&
              (!passed ? (
                <ParentGate onPass={() => allow(true)} onClose={cancel} />
              ) : (
                <div className="leagueShade">
                  <div className="leagueCard">
                    <h2>おうちの方へ</h2>
                    <p>
                      {me && label(me)} ／ {title} ／ {score}点
                    </p>
                    <p>
                      {action === 'share'
                        ? '名前・識別番号・競技・点数を含むリンクを共有します。受け取った人の端末にも記録が残ります。'
                        : action === 'post'
                          ? '名前・識別番号・競技・点数をサーバーに送り、誰でも見られる順位表に載せます。このブラウザから取り消せます。データを消す前に公開を取り消してください。'
                          : 'この競技の公開記録を削除します。端末のベストは残ります。'}
                    </p>
                    <button data-touch className="leagueMain" disabled={busy} onClick={confirm}>
                      {busy
                        ? '処理中…'
                        : action === 'share'
                          ? typeof navigator.share === 'function'
                            ? '共有画面を開く'
                            : 'リンクをコピー'
                          : action === 'post'
                            ? '公開する'
                            : '削除する'}
                    </button>
                    <button data-touch disabled={busy} onClick={cancel}>
                      やめる
                    </button>
                  </div>
                </div>
              ))}
          </div>,
          document.body,
        )}
    </>
  )
}
