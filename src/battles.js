import { Chess } from 'chess.js'

export const roles = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }
export const sequences = {
  w: {
    p: 'Sunlance',
    n: 'Skybreaker',
    b: 'Pillar of dawn',
    r: 'Fault line',
    q: 'Golden tempest',
    k: 'Solar verdict',
  },
  b: {
    p: 'Arc shock',
    n: 'Phantom rush',
    b: 'Event horizon',
    r: 'Gravity well',
    q: 'Violet flurry',
    k: 'Time fracture',
  },
}
export const speeds = ['Full', 'Quick', 'Off']
export function clip(move, records, speed, manual = false) {
  if (!move || speed === 'Off') return null
  const mate = move.san.endsWith('#')
  if (!mate && !move.captured) return null
  const chess = new Chess(move.after)
  const king = mate
    ? chess
        .board()
        .flat()
        .find((p) => p?.type === 'k' && p.color !== move.color).square
    : null
  const count = records.filter((m) => m.captured).length
  const secret = move.flags.includes('e')
    ? 'passage'
    : move.piece === 'p' && move.captured === 'q'
      ? 'coronation'
      : move.captured && count % 5 === 1
        ? 'gate'
        : ''
  const quick = speed === 'Quick'
  const duration = move.captured ? (quick ? 915 : manual ? 4100 : 3020) : quick ? 240 : 530
  const finale = mate ? (quick ? 750 : manual ? 3450 : 2450) : 0
  return {
    ...move,
    trap: secret === 'gate' || secret === 'passage',
    secret,
    quick,
    king,
    duration,
    finale,
    manual,
  }
}
export function sample(side, role) {
  const game = new Chess()
  if (role === 'mate') {
    const moves =
      side === 'w' ? ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'] : ['f3', 'e5', 'g4', 'Qh4#']
    return moves.map((m) => game.move(m)).at(-1)
  }
  game.clear()
  const other = side === 'w' ? 'b' : 'w'
  const square = (s) => (side === 'w' ? s : s[0] + (9 - Number(s[1])))
  const from = square({ p: 'd4', n: 'c4', b: 'b2', r: 'a5', q: 'b5', k: 'd5' }[role])
  const to = square('e5')
  if (role !== 'k') game.put({ type: 'k', color: side }, square('a1'))
  game.put({ type: 'k', color: other }, square('h8'))
  game.put({ type: role, color: side }, from)
  game.put({ type: 'n', color: other }, to)
  if (side === 'b') game.load(game.fen().replace(' w ', ' b '))
  return game.move({ from, to })
}
