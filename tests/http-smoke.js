import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'ubik-http-'))
const port = process.env.TEST_PORT || '18768'
const host = 'http://127.0.0.1:' + port
const app = spawn(process.execPath, ['server/app.mjs', '--demo'], {
  env: { PORT: port, DATA_DIR: dir },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const exit = once(app, 'exit')
const ready = once(app.stdout, 'data')
try {
  await Promise.race([
    ready,
    exit.then(() => {
      throw Error('Server did not start')
    }),
  ])
  function client() {
    let cookie = ''
    return async (path, data, status = 200, origin = host) => {
      const r = await fetch(host + '/api/' + path, {
        method: data ? 'POST' : 'GET',
        headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      })
      assert.equal(r.status, status, path)
      if (r.headers.has('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0]
      return r.json()
    }
  }
  const a = client(),
    b = client(),
    c = client()
  await a('demo', {}, 403, 'https://other.example')
  for (const user of [a, b, c]) await user('demo', {})
  const { id } = await a('create', { side: 'w', level: null })
  assert.ok((await a('lobby')).active === id)
  assert.equal((await b('join', { id })).side, 'b')
  await c('game?id=' + id, null, 404)
  for (const [ply, m] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
    const user = ply % 2 ? b : a
    const payload = { id, ply, from: m.slice(0, 2), to: m.slice(2) }
    await user('move', payload)
    await user('move', payload, 409)
    const other = await (user === a ? b : a)('game?id=' + id)
    assert.equal(other.line.length, ply + 1)
  }
  assert.equal((await b('lobby')).me.pvp, 25)
  assert.equal((await a('lobby')).me.pvp, 0)
  assert.equal((await b('lobby')).leaders.length, 1)
  await b('logout', {})
  assert.equal((await b('lobby')).me, null)
  console.log(
    'HTTP test passed: two players, invitation, participant-only board, move sync, checkmate, one 25-point award and sign-out.',
  )
} finally {
  app.kill()
  await exit
  rmSync(dir, { recursive: true, force: true })
}
