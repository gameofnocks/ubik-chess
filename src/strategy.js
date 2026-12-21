export const value = { p: 100, n: 321, b: 336, r: 505, q: 930, k: 0 }

// chess.js uses 0x88 board indices internally. Inspect the root once per turn,
// keeping all personality work out of the recursive search.
const file = (i) => i & 7
const row = (i) => i >> 4
const square = (i) => 'abcdefgh'[file(i)] + (8 - row(i))
const distance = (a, b) => Math.max(Math.abs(file(a) - file(b)), Math.abs(row(a) - row(b)))
const centrality = (i) => 7 - Math.abs(file(i) - 3.5) - Math.abs(row(i) - 3.5)

export function preferences(game, moves, player, settings) {
  const { opening, weights } = player.plan
  const us = game.turn(),
    direction = us === 'w' ? -1 : 1
  const turn = game.moveNumber()
  const pieces = Object.entries(game._board)
    .filter(([, p]) => p)
    .map(([i, p]) => [Number(i), p])
  const material = pieces.reduce((n, [, p]) => n + (p.color === us ? 1 : -1) * value[p.type], 0)
  const ending = pieces.filter(([, p]) => p.type !== 'p' && p.type !== 'k').length <= 4
  const targets = pieces.filter(([, p]) => p.color !== us && p.type !== 'p').map(([i]) => i)
  const early = turn <= 8 && !ending
  // The same opponent plays the opposite color after a knockout draw.
  const bookMoves =
    early && us !== player.side
      ? opening.map((code) => code.replace(/[1-8]/g, (rank) => String(9 - Number(rank))))
      : opening
  const priority = early
    ? bookMoves.find((code) => moves.some((m) => square(m.from) + square(m.to) === code))
    : null
  const bonuses = new Map()
  // Keep the style visible through a beginner's noise. At the top of the
  // ladder, cap the bonus at about a quarter pawn after the opening move.
  const unit = 3 + settings.noise * 0.13
  const cap = 22 + settings.noise * 0.92
  for (const m of moves) {
    game._makeMove(m)
    const them = game.turn()
    const { piece, from, to, captured } = m
    const pawn = piece === 'p',
      x = file(to),
      step = direction * (row(to) - row(from))
    const king = game._kings[them]
    const danger = game._attacked(them, to)
    const covered = game._attacked(us, to)
    const trade = captured && danger
    const check = game.inCheck()
    const ahead = to + direction * 16
    const opposingPawn = (i) => game._board[i]?.type === 'p' && game._board[i].color === them
    const support = (i) => game._board[i]?.type === 'p' && game._board[i].color === us
    let contacts = 0
    if (weights.contact || weights.fork) {
      for (const i of targets) {
        if (i !== to && game._attacked(us, i, true).includes(square(to))) contacts++
      }
    }
    const passer =
      pawn &&
      !m.promotion &&
      !pieces.some(([i, p]) => {
        return (
          p.type === 'p' &&
          p.color === them &&
          Math.abs(file(i) - x) <= 1 &&
          direction * (row(i) - row(to)) > 0
        )
      })
    const features = {
      p: pawn,
      n: piece === 'n',
      b: piece === 'b',
      r: piece === 'r',
      q: piece === 'q',
      center: (centrality(to) - centrality(from)) / 3,
      advance: step > 0,
      retreat: step < 0,
      flank: x <= 1 || x >= 6,
      kingWing: x >= 5 && step > 0,
      develop: early && 'bn'.includes(piece) && row(from) === (us === 'w' ? 7 : 0),
      earlyQueen: early && piece === 'q',
      castle: piece === 'k' && Math.abs(to - from) === 2,
      endKing: ending && piece === 'k' && centrality(to) > centrality(from),
      chain: pawn && [15, 17, -15, -17].some((d) => support(to + d)),
      lock: pawn && opposingPawn(ahead),
      break: pawn && (Boolean(captured) || opposingPawn(ahead - 1) || opposingPawn(ahead + 1)),
      open:
        'brq'.includes(piece) &&
        !pieces.some(([i, p]) => p.type === 'p' && file(i) === x && i !== to),
      capture: Boolean(captured),
      trade: Boolean(trade),
      simplify: Boolean(trade && material > 50 && captured !== 'p'),
      loot: Boolean(captured && (!danger || value[captured] > value[piece])),
      safe: covered && !danger,
      risk: danger && !covered && !pawn && !captured,
      offer: early && pawn && danger && !covered && !captured,
      passer,
      check,
      contact: contacts > 0,
      fork: contacts >= 2,
      kingHunt:
        piece !== 'k' && distance(to, king) <= 2 && distance(to, king) < distance(from, king),
    }
    game._undoMove()
    let score = player.favor === piece ? 2 : 0
    for (const [key, weight] of Object.entries(weights)) score += weight * Number(features[key])
    const book = priority === square(from) + square(to) ? (turn <= 3 ? 1 : (9 - turn) / 6) : 0
    const preference = score * unit + book * (20 + settings.noise * 0.55)
    const firstMove = turn === 1 && book ? 21 : 0
    bonuses.set(m, Math.max(-cap, Math.min(cap, preference)) + firstMove)
  }
  return bonuses
}
