import test from 'node:test'
import assert from 'node:assert/strict'
import { frontFrame, renderPortrait } from '../src/portrait.js'
import { ladder } from '../src/opponents.js'

test('each campaign look shows a single front-facing frame', () => {
  const paths = ladder.flatMap((r) => [r.sheet, ...r.alternate_sheets])
  assert.equal(paths.length, 33)
  for (const path of paths) {
    const [x, y, w, h] = frontFrame(path)
    assert.ok(x >= 0 && y >= 0 && x + w < 680 && y + h < 850, path)
    assert.equal(w / h, 0.8)
  }
})
test('a late decode never replaces a newer outfit', async (t) => {
  const calls = []
  const canvas = { dataset: {}, getContext: () => ({ drawImage: (...args) => calls.push(args) }) }
  const pending = {}
  const original = globalThis.Image
  t.after(() => {
    if (original) globalThis.Image = original
    else delete globalThis.Image
  })
  globalThis.Image = class {
    decode() {
      return new Promise((resolve) => {
        pending[this.src] = resolve
      })
    }
  }
  const first = renderPortrait(canvas, 'sheets/omar.jpg', 'first')
  const second = renderPortrait(canvas, 'sheets/omar-alt.jpg', 'second')
  pending.second()
  await second
  pending.first()
  await first
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0].src, 'second')
  assert.deepEqual(calls[0].slice(1), [
    ...frontFrame('sheets/omar-alt.jpg'),
    0,
    0,
    canvas.width,
    canvas.height,
  ])
})
