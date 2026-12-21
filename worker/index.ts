import { DurableObject } from 'cloudflare:workers'
import { boards, valid, publicTag } from '../src/lib/rank'
import { schema, submit, remove, top, mine } from './sql'
type Env = { LEAGUE: DurableObjectNamespace<League>; PUBLISH_LIMIT: RateLimit }
export class League extends DurableObject<Env> {
  async fetch(req: Request) {
    const url = new URL(req.url),
      board = url.pathname.split('/').pop()!,
      tag = url.searchParams.get('tag') || ''
    if (!/^[a-f0-9]{12}$/.test(tag)) return new Response(null, { status: 400 })
    const db = this.ctx.storage.sql
    db.exec(schema)
    if (req.method !== 'GET') {
      if (
        !['POST', 'DELETE'].includes(req.method) ||
        req.headers.get('content-type') !== 'application/json' ||
        Number(req.headers.get('content-length') ?? 9999) > 512
      )
        return new Response(null, { status: 400 })
      const data = await req.json<any>().catch(() => null)
      if (
        !data ||
        !valid({ name: data.name, score: data.score, board, tag }) ||
        typeof data.secret !== 'string' ||
        !/^([a-f0-9]{32})$/.test(data.secret)
      )
        return new Response(null, { status: 400 })
      if ((await publicTag(data.secret)) !== tag) return new Response(null, { status: 403 })
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data.secret))
      const owner = Array.from(new Uint8Array(hash)).join('.')
      if (req.method === 'DELETE') db.exec(remove, tag, owner)
      else {
        const now = Date.now()
        if (db.exec('SELECT 1 FROM scores WHERE tag=? AND updated>?', tag, now - 3000).toArray().length)
          return new Response(null, { status: 429 })
        if (!db.exec(submit, tag, owner, data.name, data.score, now).toArray().length)
          return new Response(null, { status: 409 })
      }
    }
    return Response.json(
      { rows: db.exec(top).toArray(), mine: db.exec(mine, tag).toArray()[0] ?? null },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url),
      origin = request.headers.get('Origin')
    const board = url.pathname.slice('/api/rank/'.length)
    if (!url.pathname.startsWith('/api/rank/') || !boards.test(board)) return new Response(null, { status: 404 })
    if (origin && origin !== url.origin && origin !== 'https://hrt1403-cpu.github.io')
      return new Response(null, { status: 403 })
    if (request.method === 'POST') {
      const limit = await env.PUBLISH_LIMIT.limit({key: request.headers.get('CF-Connecting-IP') || 'local'})
      if (!limit.success) return new Response(null, {status: 429})
    }
    const res =
      request.method === 'OPTIONS'
        ? new Response(null, { status: 204 })
        : await env.LEAGUE.getByName(board).fetch(request)
    const out = new Response(res.body, res)
    if (origin) out.headers.set('Access-Control-Allow-Origin', origin)
    out.headers.set('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
    out.headers.set('Access-Control-Allow-Headers', 'Content-Type')
    return out
  },
}
