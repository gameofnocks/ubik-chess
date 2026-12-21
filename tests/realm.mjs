import test from 'node:test'
import assert from 'node:assert/strict'
import { createRealm } from '../server/realm.mjs'
import { loginConfig, authorize, token } from '../server/login.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function fixture(t) {
  const db = createRealm(':memory:')
  t.after(() => db.close())
  const [w, b, c] = ['x:1', 'telegram:2', 'x:3'].map((n) => db.player(db.session(n)))
  const { id } = db.create(w, { side: 'w', level: null })
  return { db, w, b, c, id }
}
test('invitations, turn ownership and duplicate moves', (t) => {
  const { db, w, b, c, id } = fixture(t)
  const e4 = { ply: 0, from: 'e2', to: 'e4' }
  assert.throws(() => db.move(w, id, e4))
  assert.throws(() => db.join(w, id))
  assert.equal(db.join(b, id).side, 'b')
  assert.throws(() => db.join(c, id))
  assert.throws(() => db.view(c, id))
  assert.throws(() => db.move(b, id, e4))
  assert.throws(() => db.move(w, id, { ...e4, to: 'e6' }))
  db.move(w, id, e4)
  assert.throws(() => db.move(w, id, e4))
  assert.deepEqual(db.view(b, id).line, [{ from: 'e2', to: 'e4' }])
  assert.equal(db.resign(w, id).result, 'cancel')
  assert.equal(db.lobby(b).me.pvp, 0)
})
test('checkmate awards points once across sessions', (t) => {
  const { db, w, b, id } = fixture(t)
  db.join(b, id)
  for (const [ply, m] of ['f2f3', 'e7e5', 'g2g4', 'd8h4'].entries()) {
    db.move(ply % 2 ? b : w, id, { ply, from: m.slice(0, 2), to: m.slice(2) })
  }
  const other = db.player(db.session('telegram:2'))
  assert.equal(db.view(other, id).points, 25)
  assert.equal(db.view(w, id).points, 0)
  assert.throws(() => db.resign(w, id))
  assert.equal(db.lobby(b).me.pvp, 25)
  assert.equal(db.lobby(b).me.cpu, 0)
  assert.equal(db.lobby(b).active, undefined)
  assert.equal(db.lobby(w).leaders.length, 1)
})
test('repetition is a draw and scores both players', (t) => {
  const { db, w, b, id } = fixture(t)
  db.join(b, id)
  for (const [ply, m] of ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'].entries())
    db.move(ply % 2 ? b : w, id, { ply, from: m.slice(0, 2), to: m.slice(2) })
  assert.equal(db.view(w, id).result, 'draw')
  for (const user of [w, b]) assert.equal(db.lobby(user).me.pvp, 5)
})
test('server plays as UBIK with persisted session and match after restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'chess-test-'))
  const file = join(dir, 'match.db')
  let db = createRealm(file)
  t.after(() => {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  const sid = db.session('telegram:hero'),
    id = db.player(sid)
  const match = db.create(id, { side: 'b', level: 0 })
  assert.equal(match.venue, 0)
  for (let i = 0; i < 100 && !db.view(id, match.id).line.length; i++) await delay(35)
  db.close()
  db = createRealm(file)
  assert.equal(db.player(sid), id)
  assert.equal(db.view(id, match.id).line.length, 1)
  db.logout(sid)
  assert.equal(db.player(sid), undefined)
})
test('each AI difficulty awards its own points at Cooling Lakes', (t) => {
  const db = createRealm(':memory:')
  t.after(() => db.close())
  const id = db.player(db.session('x:abc'))
  for (const level of [0, 1, 2]) {
    const game = db.create(id, { side: 'w', level })
    assert.equal(game.venue, 1)
    // Replay a known mate through the server rules. The internal bot key is never a session.
    for (const [ply, m] of ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'].entries())
      db.move(ply % 2 ? '@cpu' : id, game.id, { ply, from: m.slice(0, 2), to: m.slice(2) })
    assert.equal(db.view(id, game.id).points, [5, 10, 20][level])
  }
  assert.equal(db.lobby(id).me.cpu, 35)
  assert.equal(db.lobby(id).me.pvp, 0)
})
test('provider configuration uses separate callbacks and PKCE without exposing secrets', () => {
  const site = 'https://chess.example',
    env = {
      X_CLIENT_ID: 'one',
      X_CLIENT_SECRET: 'hidden',
      TELEGRAM_CLIENT_ID: 'two',
      TELEGRAM_CLIENT_SECRET: 'hidden',
    }
  assert.deepEqual(loginConfig(site, {}), {})
  for (const [name, cfg] of Object.entries(loginConfig(site, env))) {
    const verifier = token(),
      state = token()
    const u = new URL(authorize(cfg, state, verifier))
    assert.equal(u.searchParams.get('redirect_uri'), site + '/auth/' + name + '/callback')
    assert.equal(u.searchParams.get('state'), state)
    assert.equal(u.searchParams.get('code_challenge_method'), 'S256')
    assert.ok(!u.href.includes('hidden') && !u.href.includes(verifier))
  }
})
