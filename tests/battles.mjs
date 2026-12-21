import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Chess } from 'chess.js'
import { clip, roles, sample, sequences } from '../src/battles.js'
import { makeEffects } from '../src/fx.js'
import { makeGate } from '../src/gate.js'
function field() {
  const scene = new T.Scene()
  const tiles = Array.from({ length: 64 }, (_, i) => {
    const tile = new T.Mesh()
    tile.position.set((i % 8) - 3.5, 0.031, (i >> 3) - 3.5)
    return tile
  })
  const fx = makeEffects(scene, tiles, () => new T.Texture())
  const gate = makeGate(scene, tiles)
  return { scene, tiles, fx, gate }
}
for (const side of ['w', 'b']) {
  for (const role of Object.keys(roles)) {
    test(sequences[side][role] + ' renders its effect and restores the tile', () => {
      const m = sample(side, role)
      assert.equal(m.color, side)
      assert.equal(m.piece, role)
      const board = new Chess(m.before)
      assert.equal(board.move(m.san).after, m.after)
      const shot = clip(m, [], 'Full', true)
      const { scene, tiles, fx } = field()
      const o = { color: side, type: role, mesh: { position: new T.Vector3(-0.5, 0.05, 0.5) } }
      const d = { end: new T.Vector3(0.5, 0.05, 0.5) }
      for (const t of [0, 0.28, 0.41, 0.526, 0.58, 0.67]) {
        fx.strike(o, d, t, new T.Vector3(1, 0, 0), shot)
        scene.updateMatrixWorld(true)
        let visible = 0
        scene.traverseVisible((node) => {
          assert.ok(node.matrixWorld.elements.every(Number.isFinite))
          if (node.isMesh || node.isSprite) visible++
        })
        if (t === 0.526) assert.ok(visible > 0)
      }
      assert.equal(tiles.filter((t) => !t.visible).length, 1)
      fx.stop()
      assert.ok(tiles.every((t) => t.visible))
      assert.ok(scene.children.every((obj) => !obj.visible))
    })
  }
  test('checkmate resolves the defeated king for ' + side, () => {
    const mate = sample(side, 'mate'),
      shot = clip(mate, [mate], 'Full')
    const game = new Chess(mate.after)
    assert.ok(game.isCheckmate())
    assert.equal(game.get(shot.king).type, 'k')
    assert.notEqual(game.get(shot.king).color, side)
    assert.ok(shot.finale > 0)
    const { scene, fx } = field()
    for (const t of [0, 0.25, 0.5, 0.75, 1]) fx.finale(new T.Vector3(), t, side)
    fx.stop()
    assert.ok(scene.children.every((obj) => !obj.visible))
  })
}
test('Off suppresses the film and Quick shortens it', () => {
  const m = sample('w', 'mate')
  assert.equal(clip(m, [m], 'Off'), null)
  const full = clip(m, [m], 'Full'),
    quick = clip(m, [m], 'Quick')
  assert.ok(quick.duration < full.duration && quick.finale < full.finale)
  const opening = new Chess().move('e4')
  assert.equal(clip(opening, [opening], 'Full'), null)
})
test('en passant and a pawn winning a queen trigger different secrets', () => {
  const a = new Chess('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2').move('exd6')
  const b = new Chess('4k3/8/3q4/4P3/8/8/8/4K3 w - - 0 2').move('exd6')
  assert.equal(clip(a, [b, a], 'Full').secret, 'passage')
  assert.equal(clip(b, [b], 'Full').secret, 'coronation')
})
test('trapdoor handles either orientation and interrupted playback', () => {
  const { gate, tiles } = field()
  for (const s of [-1, 1]) {
    const p = new T.Vector3(3.5 * s, 0.05, -3.5 * s)
    gate.play(p, s === 1 ? 'b' : 'w', 0.5)
    assert.equal(tiles.filter((t) => !t.visible).length, 1)
    gate.stop()
    assert.ok(tiles.every((t) => t.visible))
  }
})
test('capture reconstruction cannot change live game state', () => {
  const game = new Chess()
  const line = ['d4', 'e5', 'dxe5', 'Nc6'].map((m) => game.move(m))
  const before = game.fen()
  const replay = clip(line[2], line.slice(0, 3), 'Full', true)
  assert.ok(replay.trap)
  assert.equal(new Chess(replay.before).move(replay.san).after, replay.after)
  assert.equal(game.fen(), before)
  assert.deepEqual(game.history(), ['d4', 'e5', 'dxe5', 'Nc6'])
})
