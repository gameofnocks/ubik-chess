import { players, profile } from './opponents.js'
import { Chess } from 'chess.js'
const value = { p: 100, n: 321, b: 336, r: 505, q: 930, k: 0 }
const sq = (i) => 'abcdefgh'[i % 16] + (8 - (i >> 4))
export function think(fen, level, rivalIndex) {
  const rival = players[rivalIndex]
  const settings = rival
    ? (rival.settings ?? profile(rival.rank))
    : {
        time: [80, 380, 1550][level],
        depth: [1, 3, 5][level],
        noise: [105, 18, 8][level],
        mistake: level === 0 ? 0.35 : 0,
      }
  const g = new Chess(fen),
    time = performance.now() + settings.time
  let nodes = 0
  function evaluate() {
    let sum = 0,
      phase = 0,
      kings = 0
    for (let i = 0; i < 120; i++) {
      if (i & 8) {
        i += 7
        continue
      }
      const p = g._board[i]
      if (!p) continue
      const s = p.color == 'w' ? 1 : -1,
        x = i % 16,
        y = s == 1 ? 7 - (i >> 4) : i >> 4,
        t = p.type
      const center = 7 - Math.abs(x - 3.5) - Math.abs(y - 3.5)
      let score = value[t]
      if (t == 'p')
        score +=
          y * 7 + center * 3 + (y >= 3 && (x == 3 || x == 4) ? 15 : 0) + Math.max(0, y - 4) * 28
      if (t == 'n' || t == 'b') score += center * (t == 'n' ? 9 : 5) - (y == 0 ? 13 : 0)
      if (t == 'r' && y == 6) score += 23
      if (t == 'k') {
        kings += s * center
        score += y == 0 && (x == 6 || x == 2) ? 34 : 0
      }
      if (t != 'p') phase += value[t]
      sum += s * score
    }
    return (sum + kings * (phase < 2100 ? 9 : -6)) * (g.turn() == 'w' ? 1 : -1)
  }
  const order = (m) =>
    (m.captured ? value[m.captured] * 10 - value[m.piece] : 0) +
    (m.promotion ? value[m.promotion] : 0)
  function search(d, a, b, ply) {
    if (!(++nodes % 128) && performance.now() > time) throw 'time'
    if (d <= 0) {
      if (d < -2) return evaluate()
      if (!g.inCheck()) {
        let v = evaluate()
        if (v >= b) return v
        a = Math.max(a, v)
      }
    }
    let moves = g._moves()
    if (!moves.length) return g.inCheck() ? ply - 100000 : 0
    if (d <= 0 && !g.inCheck()) moves = moves.filter((m) => m.captured || m.promotion)
    moves.sort((a, b) => order(b) - order(a))
    for (let m of moves) {
      g._makeMove(m)
      let v = -search(d - 1, -b, -a, ply + 1)
      g._undoMove()
      if (v >= b) return v
      if (v > a) a = v
    }
    return a
  }
  const list = g._moves().sort(() => Math.random() - 0.5)
  const has = (...tags) => !!rival?.settings && tags.some((tag) => rival.style.includes(tag))
  function bias(m) {
    if (!rival?.settings) return rival?.favor === m.piece ? 16 : 0
    const to = sq(m.to)
    const center = /^[de][45]$/.test(to)
    const check = g.inCheck()
    let v = 0
    if (has('trades', 'cold') && m.captured) v += 26
    if (has('hoards', 'closed', 'patient')) v += m.captured ? -20 : m.piece === 'p' ? 12 : 4
    if (has('book', 'classical', 'plans', 'positional', 'solid')) {
      if (['e4', 'd4', 'e5', 'd5', 'f3', 'f6', 'c3', 'c6'].includes(to))
        v += m.piece === 'n' || center ? 19 : 3
      if (m.piece === 'k' && Math.abs(m.from - m.to) === 2) v += 22
    }
    if (
      has('gambits', 'sacrifices', 'aggressive', 'tempo', 'kingside-attack', 'presses', 'traps')
    ) {
      if (check) v += 24
      if (m.captured) v += 7
      if (has('kingside-attack') && /^[fgh]/.test(to)) v += 13
      if (has('gambits', 'sacrifices') && center) v += 17
    }
    if (has('open-lines') && 'rb'.includes(m.piece)) v += 18
    if (has('odd-openings') && g.moveNumber() <= 4 && /^[abgh]/.test(to)) v += 35
    if (has('rigid') && m.piece === 'p') v += 14
    if (has('prophecy') && check) v += 28
    return v
  }
  let best = list[0]
  if (Math.random() >= settings.mistake) {
    for (let d = 1; d <= settings.depth; d++) {
      let choice = null,
        top = -Infinity
      try {
        for (let m of list) {
          g._makeMove(m)
          let bonus = Math.random() * settings.noise + bias(m)
          let score = -search(d - 1, -Infinity, -top + bonus, 1) + bonus
          g._undoMove()
          if (score > top) {
            top = score
            choice = m
          }
        }
      } catch (e) {
        if (e == 'time') break
        throw e
      }
      best = choice
      list.splice(list.indexOf(best), 1)
      list.unshift(best)
    }
  }
  return { from: sq(best.from), to: sq(best.to), promotion: best.promotion }
}
if (typeof self !== 'undefined') self.onmessage = ({ data }) => self.postMessage(think(...data))
