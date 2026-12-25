// Dev-only API for `vite dev`: serves the real Vercel handlers when the Supabase
// environment variables are set, and a self-contained demo dataset otherwise.
// It never ships to production — the Vercel `api/` functions run there instead.
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { demoCatalog, demoEstates } from './demo-data'

type Handler = (req: DevRequest, res: DevResponse) => void | Promise<void>
interface DevRequest extends IncomingMessage { body?: unknown; query?: Record<string, string> }
interface DevResponse extends ServerResponse { status(code: number): DevResponse; json(payload: unknown): void }

const REAL_KEYS = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']
const handlerNames = ['account', 'catalog', 'estates', 'leads', 'publications', 'reference', 'team', 'upload']

// ---- demo state (per running dev server) ------------------------------------
const sessions = new Map<string, { saves: Set<number>; requests: Record<string, unknown>[] }>()
const session = (key: string) => {
  let entry = sessions.get(key)
  if (!entry) { entry = { saves: new Set(), requests: [] }; sessions.set(key, entry) }
  return entry
}
let nextLeadId = 21000

const json = (res: DevResponse, code: number, payload: unknown) => { res.status(code); res.json(payload) }

const demo: Record<string, Handler> = {
  catalog: (req, res) => { if (req.method === 'GET') return json(res, 200, demoCatalog); json(res, 405, { error: 'Method not allowed' }) },
  estates: (req, res) => {
    if (req.method === 'GET' && req.query?.scope !== 'team') return json(res, 200, demoEstates)
    json(res, 403, { error: 'Demo mode: the workspace needs the live database.' })
  },
  account: (req, res) => {
    const key = String(req.headers.authorization || 'anonymous')
    const entry = session(key)
    if (req.method === 'GET') return json(res, 200, { role: 'visitor', protected: false, saves: [...entry.saves], requests: entry.requests })
    const body = (req.body ?? {}) as { id?: number }
    const exists = demoEstates.some(e => e.id === body.id)
    if (!exists) return json(res, 404, { error: 'Not found', status: 404 })
    if (req.method === 'POST') { entry.saves.add(body.id!); return json(res, 201, { estate_id: body.id }) }
    if (req.method === 'DELETE') { entry.saves.delete(body.id!); return json(res, 200, { ok: true }) }
    json(res, 405, { error: 'Method not allowed' })
  },
  leads: (req, res) => {
    const key = String(req.headers.authorization || 'anonymous')
    const body = (req.body ?? {}) as { reason?: string; website?: string; estate_id?: number; images?: unknown }
    if (req.method !== 'POST') return json(res, 403, { error: 'Demo mode: the workspace needs the live database.' })
    if (body.website) return json(res, 400, { error: 'Request refused', status: 400 })
    const known = demoCatalog.reasons.some(r => r.id === body.reason)
    if (!known) return json(res, 400, { error: 'Request refused', status: 400 })
    if (body.images!==undefined && (body.reason!=='sale' || !Array.isArray(body.images) || body.images.length>8 || !body.images.every(image=>typeof image==='string' && /^[A-Za-z0-9+/]+={0,2}$/.test(image)) || body.images.reduce((size,image)=>size+image.length,0)>2200000)) return json(res,400,{error:'Invalid photos'})
    const id=++nextLeadId
    const receipt = { id, ...(body.reason==='sale'?{file_id:id}:{}), reason: body.reason, estate_id: body.estate_id ?? null, stage: 'new', created_at: new Date().toISOString() }
    session(key).requests.unshift(receipt)
    json(res, 201, receipt)
  },
  reference: (req, res) => {
    const code = req.query?.code ?? ''
    for (const entry of sessions.values()) {
      for (const item of entry.requests) {
        const ticket = item as { id: number; reason: string }
        if (String(30000 + ticket.id) === code) {
          return json(res, 200, { code, kind: 'request', id: ticket.id, caption: 'درخواست ثبت‌شده در حالت نمایشی', canRequest: true, sourceVersion: 1 })
        }
      }
    }
    const listing = demoEstates.find(e => String(3000 + e.id) === code)
    if (listing) return json(res, 200, { code, kind: 'file', id: listing.id, caption: listing.title, canRequest: true, sourceVersion: 1 })
    json(res, 404, { error: 'Not found', status: 404 })
  },
}

// ---- plumbing ---------------------------------------------------------------
function prepare(req: DevRequest, res: DevResponse): Promise<void> {
  res.status = code => { res.statusCode = code; return res }
  res.json = payload => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(payload)) }
  const url = new URL(req.url ?? '/', 'http://localhost')
  req.query = Object.fromEntries(url.searchParams)
  if (req.method === 'GET' || req.method === 'HEAD') { req.body = undefined; return Promise.resolve() }
  return new Promise(resolve => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > 3_000_000) { req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try { req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {} } catch { req.body = {} }
      resolve()
    })
    req.on('error', () => resolve())
  })
}

async function dispatch(req: DevRequest, res: DevResponse) {
  const name = (req.url ?? '').split('?')[0].replace(/^\/api\//, '')
  const real = REAL_KEYS.every(key => process.env[key])
  if (real && handlerNames.includes(name)) {
    const mod = await import(`../api/${name}.js`) as { default: Handler }
    await mod.default(req, res)
    return
  }
  const handler = demo[name]
  if (handler) return handler(req, res)
  json(res, 404, { error: 'Not found', status: 404 })
}

export function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      // The handlers read plain process.env; make .env files visible to them.
      const env = loadEnv(server.config.mode, server.config.root, '')
      for (const [key, value] of Object.entries(env)) if (!process.env[key]) process.env[key] = value
      server.middlewares.use((req, res, next) => {
        if (!(req.url ?? '').startsWith('/api')) return next()
        prepare(req as DevRequest, res as DevResponse)
          .then(() => dispatch(req as DevRequest, res as DevResponse))
          .catch(() => { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end('{"error":"Service unavailable","status":500}') })
      })
    },
  }
}
