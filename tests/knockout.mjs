import test from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { preferences } from '../src/strategy.js'
import { timeoutResult } from '../src/knockout.js'
import { players } from '../src/opponents.js'
import { MatchClock, clockText, drawCup, pairing, settle, YOU } from '../src/knockout.js'

function finish(cup, outcome, random = () => 0.5) {
  assert.equal(cup.phase, 'ready')
  cup.phase = 'live'
  settle(cup, outcome, 'Test result', random)
}
function validate(cup) {
  assert.deepEqual(
    cup.stages.map((r) => r.length),
    [16, 8, 4, 2, 1],
  )
  for (let i = 1; i < 5; i++) {
    const prev = cup.stages[i - 1]
    cup.stages[i].forEach((id, j) => assert.ok(prev.slice(2 * j, 2 * j + 2).includes(id)))
  }
}
test('16 distinct entrants, one human and 15 visible roster characters', () => {
  for (const sample of [0, 0.2, 0.75, 0.999999]) {
    const cup = drawCup(() => sample)
    const field = cup.stages[0]
    assert.equal(field.length, 16)
    assert.equal(new Set(field).size, 16)
    assert.equal(field[0], YOU)
    assert.ok(field.slice(1).every((i) => players[i].sheet && !players[i].hidden))
    const { opponent, human } = pairing(cup)
    assert.equal(opponent, field[1])
    assert.notEqual(human, players[opponent].side)
  }
})
test('four wins take the title against a progressively stronger field', () => {
  const cup = drawCup()
  let rank = 0
  for (let i = 0; i < 4; i++) {
    const opponent = players[pairing(cup).opponent]
    assert.ok(opponent.rank > rank)
    rank = opponent.rank
    finish(cup, 'win')
  }
  validate(cup)
  assert.equal(cup.phase, 'champion')
  assert.equal(cup.stages[4][0], YOU)
  settle(cup, 'loss', 'late timeout')
  assert.equal(cup.phase, 'champion')
})
test('elimination at every stage completes the remaining bracket without the human', () => {
  for (let r = 0; r < 4; r++) {
    const cup = drawCup()
    for (let i = 0; i < r; i++) finish(cup, 'win')
    const { opponent } = pairing(cup)
    finish(cup, 'loss')
    assert.equal(cup.phase, 'out')
    assert.equal(cup.stages[r + 1][0], opponent)
    assert.ok(cup.stages.slice(r + 1).every((field) => !field.includes(YOU)))
    validate(cup)
  }
})
test('draws keep the same opponent and alternate sides until a decisive result', () => {
  const cup = drawCup()
  const original = pairing(cup)
  finish(cup, 'draw')
  assert.equal(cup.stages.length, 1)
  assert.equal(pairing(cup).opponent, original.opponent)
  assert.notEqual(pairing(cup).human, original.human)
  finish(cup, 'draw')
  assert.deepEqual(pairing(cup), original)
  finish(cup, 'win')
  assert.equal(cup.rematch, 0)
  assert.equal(cup.round, 1)
})
test('each side gets exactly five minutes, with no increment or animation time', () => {
  const clock = new MatchClock()
  assert.equal(clockText(clock.read('w', 50000)), '5:00')
  clock.start('w', 50000)
  assert.equal(clock.read('b', 55000), 300000)
  assert.throws(() => clock.start('b', 60000))
  assert.equal(clock.stop(60000), null)
  assert.equal(clockText(clock.read('w', 120000)), '4:50')
  clock.start('b', 120000)
  clock.stop(121000)
  assert.equal(clock.read('b', 121000), 299000)
  clock.start('w', 125000)
  assert.equal(clockText(clock.read('w', 414999)), '0:01')
  assert.equal(clock.stop(415000), 'w')
  assert.equal(clockText(clock.read('w', 450000)), '0:00')
  assert.equal(clock.read('b', 450000), 299000)
})
test('delayed clock checks flag the player, even if a tab missed timer ticks', () => {
  const clock = new MatchClock()
  clock.start('b', 123)
  assert.equal(clock.stop(500000), 'b')
  assert.equal(clock.read('b', 500000), 0)
})

test('time forfeits decide the match except against a lone king', () => {
  const game = new Chess()
  assert.equal(timeoutResult(game, 'w', 'w', 'Nacho')[0], 'loss')
  assert.equal(timeoutResult(game, 'b', 'w', 'Nacho')[0], 'win')
  const ending = new Chess('7k/8/5K2/8/8/8/4R3/8 w - - 0 1')
  assert.equal(timeoutResult(ending, 'w', 'w', 'Nacho')[0], 'draw')
  assert.equal(timeoutResult(ending, 'b', 'w', 'Nacho')[0], 'win')
})
test('on a rematch Nacho mirrors the knight opening from Black to White', () => {
  const cup = drawCup(() => 0)
  finish(cup, 'draw')
  const { human, opponent } = pairing(cup)
  assert.equal(human, 'b')
  const game = new Chess()
  const moves = game._moves()
  const scores = preferences(game, moves, players[opponent], { noise: 0 })
  const [best] = moves.sort((a, b) => scores.get(b) - scores.get(a))
  assert.equal(
    game.moves()[game._moves().findIndex((m) => m.from === best.from && m.to === best.to)],
    'Na3',
  )
})
