import { Chess } from 'chess.js'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
import test from 'node:test'
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const source = JSON.parse(html.match(/type="application\/json">\s*(.*?)\s*<\/script>/s)[1])

function choose(game, level) {
  let next
  const self = { postMessage: (m) => (next = m) }
  runInNewContext(source, { self, performance })
  self.onmessage({ data: [game.fen(), level] })
  return next
}

test('build embeds the package version and all three models', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
  assert.ok(html.includes('name="application-version" content="' + version + '"'))
  const models = [...html.matchAll(/<script [^>]*type="model\/gltf-binary"[^>]*>(.*?)<\/script>/gs)]
  assert.equal(models.length, 3)
  for (const [, data] of models) {
    const bytes = Buffer.from(data, 'base64')
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
    assert.equal(bytes.readUInt32LE(8), bytes.length)
  }
  assert.ok(!/<script[^>]+\ssrc=/.test(html))
})

for (const level of [0, 1, 2]) {
  test('computer plays a legal move on level ' + (level + 1), () => {
    const game = new Chess()
    assert.ok(game.move(choose(game, level)))
  })
}
for (const [f, m, flag] of [
  ['r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1', 'O-O', 'k'],
  ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'exd6', 'e'],
  ['4k3/P7/8/8/8/8/8/4K3 w - - 0 1', 'a8=N', 'p'],
]) {
  test('special move ' + m, () => {
    const b = new Chess(f)
    assert.ok(b.move(m).flags.includes(flag))
    b.undo()
    assert.equal(b.fen(), f)
  })
}
test('computer delivers mate in one', () => {
  const mate = new Chess()
  for (const m of ['f3', 'e5', 'g4']) mate.move(m)
  mate.move(choose(mate, 1))
  assert.ok(mate.isCheckmate())
})

test('the offline build carries variable-width Archivo and both Inter weights', () => {
  for (const path of [
    '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2',
    '@fontsource/inter/files/inter-latin-500-normal.woff2',
    '@fontsource/inter/files/inter-latin-700-normal.woff2',
  ]) {
    const bytes = readFileSync(new URL('../node_modules/' + path, import.meta.url))
    assert.ok(html.includes('data:font/woff2;base64,' + bytes.toString('base64')))
  }
  assert.match(html, /font-family: Archivo,[^;]+;\s*font-weight: 860;\s*font-stretch: 70%;/)
  assert.ok(html.includes("font-variation-settings: 'wdth' 70;"))
})
