import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRealm, requireThat } from './realm.mjs'
import { token, hash, loginConfig, authorize, identity } from './login.mjs'
const env = process.env,
  port = Number(env.PORT || 4173),
  local = 'http://127.0.0.1:' + port
const site = env.PUBLIC_ORIGIN || local
if (site !== local && (!site.startsWith('https://') || new URL(site).origin !== site))
  throw Error('Use an HTTPS origin without a trailing slash')
const dev = process.argv.includes('--demo')
if (dev && (site !== local || env.NODE_ENV === 'production'))
  throw Error('Demo accounts are loopback-only')
const data = env.DATA_DIR || './data'
mkdirSync(data, { recursive: true })
const realm = createRealm(data + (dev ? '/demo.db' : '/realm.db'))
const gameFile = new URL('../index.html', import.meta.url)
const game = dev ? null : readFileSync(gameFile)
const providers = dev ? {} : loginConfig(site, env)
const pending = new Map(),
  buckets = new Map()
const cookie = (key, value, age) =>
  key +
  '=' +
  value +
  '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
  age +
  (site === local ? '' : '; Secure')
setInterval(() => {
  for (const [k, v] of pending) if (v.until < Date.now()) pending.delete(k)
  buckets.clear()
}, 60000).unref()
createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const json = (v, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(v))
  }
  const redirect = (url) => {
    res.writeHead(303, { Location: url })
    res.end()
  }
  try {
    requireThat(req.headers.host === new URL(site).host, 'Unexpected host.', 403)
    const url = new URL(req.url, site),
      path = url.pathname
    if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      return res.end(game ?? readFileSync(gameFile))
    }
    const cookies = Object.fromEntries(
      (req.headers.cookie || '').split(/; */).map((x) => x.split('=')),
    )
    const sid = cookies.ubik || '',
      id = realm.player(sid)
    const rate = hash(id || req.socket.remoteAddress)
    buckets.set(rate, (buckets.get(rate) || 0) + 1)
    requireThat(buckets.get(rate) < 240, 'Please slow down.', 429)
    const auth = path.match(/^\/auth\/(x|telegram)(\/callback)?$/)
    if (req.method === 'GET' && auth && providers[auth[1]]) {
      const provider = auth[1],
        config = providers[provider]
      if (!auth[2]) {
        const key = token(),
          verifier = token(),
          state = token()
        pending.set(hash(key), { provider, state, verifier, until: Date.now() + 600000 })
        res.setHeader('Set-Cookie', cookie('flow', key, 600))
        return redirect(authorize(config, state, verifier))
      }
      const key = hash(cookies.flow || ''),
        flow = pending.get(key),
        code = url.searchParams.get('code')
      pending.delete(key)
      if (
        !code ||
        !flow ||
        flow.state !== url.searchParams.get('state') ||
        flow.provider !== provider ||
        flow.until < Date.now()
      )
        return redirect('/?login=failed')
      try {
        const subject = await identity(provider, config, { value: code, verifier: flow.verifier })
        realm.logout(sid)
        res.setHeader('Set-Cookie', [
          cookie('flow', '', 0),
          cookie('ubik', realm.session(subject), 604800),
        ])
        return redirect('/?online')
      } catch {
        return redirect('/?login=failed')
      }
    }
    if (req.method === 'GET' && path === '/api/lobby')
      return json({ ...realm.lobby(id), providers: Object.keys(providers), dev })
    if (req.method === 'GET' && path === '/api/game' && id)
      return json(realm.view(id, url.searchParams.get('id')))
    requireThat(req.method === 'POST' && path.startsWith('/api/'), 'Not found.', 404)
    requireThat(
      req.headers.origin === site && req.headers['content-type'] === 'application/json',
      'Invalid origin.',
      403,
    )
    let raw = ''
    for await (const part of req) {
      raw += part
      requireThat(raw.length < 2048, 'Too large.', 413)
    }
    let b
    try {
      b = JSON.parse(raw)
    } catch {
      requireThat(false)
    }
    requireThat(b && typeof b === 'object')
    if (dev && path === '/api/demo') {
      res.setHeader('Set-Cookie', cookie('ubik', realm.session('demo:' + token()), 604800))
      return json({ ok: true })
    }
    requireThat(id, 'Please sign in again.', 401)
    if (path === '/api/logout') {
      realm.logout(sid)
      res.setHeader('Set-Cookie', cookie('ubik', '', 0))
      return json({ ok: true })
    }
    if (path === '/api/create') return json(realm.create(id, b))
    requireThat(typeof b.id === 'string')
    if (path === '/api/join') return json(realm.join(id, b.id))
    if (path === '/api/resign') return json(realm.resign(id, b.id))
    if (path === '/api/move') {
      realm.move(id, b.id, b)
      return json(realm.view(id, b.id))
    }
    json({ error: 'Not found.' }, 404)
  } catch (e) {
    json({ error: e.status ? e.message : 'Request could not be completed.' }, e.status || 500)
  }
}).listen(port, site === local ? '127.0.0.1' : env.HOST || '127.0.0.1', () =>
  console.log('UBIK CHESS ' + site + (dev ? ' · local demo' : '')),
)
