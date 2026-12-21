import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { think } from '../src/ai.js'
import { players, profile } from '../src/opponents.js'
import { preferences } from '../src/strategy.js'

const index = (key) => players.findIndex((p) => p.key === key)
const middlegame = 'r1bqkb1r/ppp2ppp/2np1n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 2 15'
const ending = '4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 37'

test('all 29 styles produce distinct preferences at equal strength and preserve the board', () => {
  const signatures = new Map()
  assert.equal(new Set(players.map((p) => p.plan.label)).size, 29)
  for (const p of players) {
    const start = new Chess()
    if (p.side === 'b') start.move('e4')
    assert.ok(start.move(p.plan.opening[0]), p.name)
    const scores = []
    for (const fen of [new Chess().fen(), middlegame, ending]) {
      const g = new Chess(fen.replace(' w ', ' ' + p.side + ' '))
      const moves = g._moves()
      const original = g.fen()
      const map = preferences(g, moves, p, { noise: 0 })
      assert.equal(map.size, moves.length)
      assert.ok([...map.values()].every(Number.isFinite), p.key)
      assert.equal(g.fen(), original)
      scores.push([...map.values()])
      const actual = preferences(g, moves, p, p.settings ?? profile(p.rank))
      assert.ok([...actual.values()].every(Number.isFinite), p.key)
    }
    // Free play shares the campaign's characters, so a free-play opponent may
    // repeat its own campaign style; no two different characters may coincide.
    const signature = JSON.stringify(scores)
    const owner = p.figure ?? p.id
    assert.ok(!signatures.has(signature) || signatures.get(signature) === owner, p.key)
    signatures.set(signature, owner)
  }
})
test('Omar chooses the defended pawn exchange, Jadi keeps the pawn', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  function move(key) {
    const g = new Chess(ending)
    return g.move(think(g.fen(), 1, index(key))).san
  }
  assert.equal(move('open-omar'), 'exd5')
  assert.equal(move('open-jadi'), 'e5')
})
test('a late opponent takes mate over its opening plan', () => {
  const g = new Chess()
  for (const m of ['f3', 'e5', 'g4']) g.move(m)
  g.move(think(g.fen(), 1, index('open-aixbt')))
  assert.ok(g.isCheckmate())
})
