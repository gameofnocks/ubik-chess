import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Chess } from 'chess.js'
import { Object3D, Vector3 } from 'three'
import { rivals, profile, ladder, frontier, earn } from '../src/opponents.js'
import { shotFor, flightPose } from '../src/world.js'
import { think } from '../src/ai.js'

const glb = readFileSync(new URL('../assets/capital.glb', import.meta.url))
const doc = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
const sites = doc.nodes.filter((n) => /^place_[a-zA-Z]+$/.test(n.name))

test('the offline build contains the studio capital revision 3 and all sixteen destinations', () => {
  assert.equal(
    createHash('sha256').update(glb).digest('hex'),
    '45bcd246088785c5102d45bc551b25bd7f9650774b1cc44c9e3612b5551e5db1',
  )
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(page.includes(glb.toString('base64')))
  assert.equal(sites.length, 16)
  assert.deepEqual(sites.map((n) => n.name).sort(), rivals.map((r) => 'place_' + r.id).sort())
  assert.equal(new Set(rivals.map((r) => r.name)).size, 16)
  assert.equal(rivals[0].id, 'quietPavilions')
  assert.equal(rivals[1].id, 'coolingLakes')
})
test('every flight starts at the same overview and finishes at its own landmark', () => {
  const arrivals = new Set()
  for (const r of rivals) {
    const node = sites.find((n) => n.name === 'place_' + r.id)
    const place = new Object3D()
    place.position.fromArray(node.translation)
    if (node.rotation) place.quaternion.fromArray(node.rotation)
    const shot = shotFor(place, r.shot)
    assert.ok(shot.focus.distanceTo(place.position) < 80)
    assert.ok(shot.eye.distanceTo(shot.focus) > 15)
    arrivals.add(shot.eye.toArray().join())
    for (const d of [650, 1700, 3600]) {
      const first = flightPose(shot, d, 0)
      assert.ok(first.center.length() < 0.001)
      assert.ok(
        first.position.distanceTo(new Vector3(0, Math.sin(1.03) * d, Math.cos(1.03) * d)) < 0.001,
      )
      for (let i = 0; i <= 100; i++) {
        const { position, center } = flightPose(shot, d, i / 100)
        assert.ok(position.y > 0 && position.distanceTo(center) > 15, r.name + ' ' + i)
        if (i === 100) {
          assert.ok(position.distanceTo(shot.eye) < 0.001)
          assert.ok(center.distanceTo(shot.focus) < 0.001)
        }
      }
    }
  }
  assert.equal(arrivals.size, 16)
})
test('the Open enforces every rung and exposes one challenger after UBIK', () => {
  const wins = new Set()
  assert.equal(ladder.length, 29)
  assert.equal(new Set(ladder.map((r) => r.id)).size, 29)
  assert.equal(new Set(ladder.slice(0, 28).map((r) => r.arena)).size, 16)
  assert.deepEqual(
    [ladder[0].id, ...ladder.slice(-3).map((r) => r.id)],
    ['nacho', 'aixbt', 'ubik', 'aurelian-voss'],
  )
  assert.equal(ladder[26].line, null)
  assert.equal(ladder[26].side, 'b')
  assert.equal(ladder[27].side, 'w')
  assert.equal(ladder[17].venue, 'Relay Line')
  assert.equal(frontier(wins), 0)
  for (const [i, r] of ladder.entries()) {
    assert.equal(r.hidden, i === 28)
    assert.equal(r.rung, i === 28 ? null : i + 1)
    assert.equal(earn(wins, i + 1), i)
    assert.equal(earn(wins, i), i + 1)
    assert.equal(earn(wins, i), i + 1)
    assert.equal(frontier(new Set(JSON.parse(JSON.stringify([...wins])))), i + 1)
  }
})
test('all 33 original character sheets ship offline and every campaign profile matches the roster', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const sheets = new Set()
  for (const r of ladder) {
    assert.deepEqual(r.settings, {
      time: r.engine.think_ms,
      depth: r.engine.max_depth,
      noise: r.engine.eval_noise_cp,
      mistake: r.engine.random_move_chance,
    })
    for (const path of [r.sheet, ...r.alternate_sheets]) {
      const image = readFileSync(new URL('../assets/' + path, import.meta.url))
      assert.equal(image.readUInt16BE(0), 0xffd8)
      const offset = html.indexOf('id="' + path + '">')
      assert.ok(offset > 0)
      assert.ok(html.startsWith(image.toString('base64'), offset + path.length + 6))
      sheets.add(path)
    }
  }
  assert.equal(sheets.size, 33)
})
test('all tournament engines can play their assigned color', () => {
  for (const [i, r] of ladder.entries()) {
    const g = new Chess(
      r.side === 'b' ? '7k/8/5K2/8/8/8/4R3/8 b - - 0 1' : '7k/8/5K2/8/8/8/4R3/8 w - - 0 1',
    )
    assert.ok(g.move(think(g.fen(), 1, rivals.length + i)))
  }
})
test('each opponent has a distinct search profile and produces a legal move', () => {
  const budgets = new Set()
  for (const [i, r] of rivals.entries()) {
    const g = new Chess()
    if (r.side === 'b') g.move('e4')
    assert.equal(g.turn(), r.side)
    const settings = profile(r.rank)
    budgets.add(settings.time)
    assert.ok(g.move(think(g.fen(), 1, i)))
  }
  assert.equal(budgets.size, 16)
})
test('the 16 selected archive files have distinct local JPEGs and documented origins', () => {
  const ids = new Set()
  for (const r of rivals) {
    assert.match(r.file, /^FIG [0-9]{4}$/)
    assert.match(r.portrait, /^https:\/\/ubikistan.org\/archive\/media\//)
    assert.equal(
      r.source,
      'https://github.com/ubikistan/archive/blob/main/characters/' + r.key + '.md',
    )
    assert.ok(r.bio.length > 60)
    const jpg = readFileSync(new URL('../assets/portraits/' + r.key + '.jpg', import.meta.url))
    assert.equal(jpg.readUInt16BE(0), 0xffd8)
    ids.add(r.file)
  }
  assert.equal(ids.size, 16)
  assert.equal(rivals.find((r) => r.key === 'cicada').venue, 'Relay Line')
})
