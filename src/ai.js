import { preferences, value } from './strategy.js'
import { players, profile } from './opponents.js'
import { Chess } from 'chess.js'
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
  const list = g._moves()
  const player = rival ?? players[g.turn() === 'w' ? 0 : 1]
  const style = preferences(g, list, player, settings)
  // Even an inaccurate move follows the opponent's instincts. No search
  // is used for these moves, preserving the roster's mistake probability.
  const instinct = new Map(
    list.map((m) => [m, Math.round(style.get(m) + Math.random() * settings.noise)]),
  )
  list.sort((a, b) => instinct.get(b) - instinct.get(a))
  let best = list[0]
  if (Math.random() >= settings.mistake) {
    for (let d = 1; d <= settings.depth; d++) {
      let choice = null,
        top = -Infinity
      try {
        for (let m of list) {
          g._makeMove(m)
          const bonus = instinct.get(m)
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
