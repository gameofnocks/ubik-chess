import { ladder, rivals, players } from './opponents.js'

export const rounds = ['Round of 16', 'Quarterfinal', 'Semifinal', 'Final']
export const YOU = -1
export const sideTime = 300000

// Place the player in the first pairing. Seed increasingly strong groups in
// the four branches that feed the human's path. No hidden entrants.
export function drawCup(random = Math.random) {
  const available = ladder
    .map((p, i) => (p.hidden ? null : i + rivals.length))
    .filter((i) => i !== null)
  const field = [YOU]
  for (const [from, to, count] of [
    [0, 5, 1],
    [5, 11, 2],
    [11, 19, 4],
    [19, available.length, 8],
  ]) {
    const pool = available.slice(from, to)
    for (let i = 0; i < count; i++)
      field.push(pool.splice(Math.floor(random() * pool.length), 1)[0])
  }
  return { stages: [field], round: 0, rematch: 0, phase: 'ready', reason: '' }
}

export function pairing(cup) {
  const opponent = cup.stages[cup.round][1]
  const side = players[opponent].side
  return { opponent, human: cup.rematch % 2 ? side : side === 'b' ? 'w' : 'b' }
}

function simulate(a, b, random) {
  const gap = players[b].rank - players[a].rank
  return random() < 1 / (1 + Math.exp(gap / 4)) ? a : b
}

export function settle(cup, outcome, reason, random = Math.random) {
  if (cup.phase !== 'live' || !['win', 'loss', 'draw'].includes(outcome)) return
  cup.reason = reason
  if (outcome === 'draw') {
    cup.rematch++
    cup.phase = 'ready'
    return
  }
  let field = cup.stages[cup.round]
  do {
    const next = []
    for (let i = 0; i < field.length; i += 2) {
      const a = field[i],
        b = field[i + 1]
      next.push(a === YOU ? (outcome === 'win' ? YOU : b) : simulate(a, b, random))
    }
    cup.stages.push(next)
    field = next
  } while (outcome === 'loss' && field.length > 1)
  if (outcome === 'loss') cup.phase = 'out'
  else if (field.length === 1) cup.phase = 'champion'
  else {
    cup.round++
    cup.phase = 'ready'
    cup.rematch = 0
  }
}

export function timeoutResult(game, flagged, human, rivalName) {
  const bareKing = game
    .board()
    .flat()
    .every((p) => !p || p.color === flagged || p.type === 'k')
  if (bareKing) return ['draw', 'Time expired against a lone king']
  return flagged === human ? ['loss', 'Your time ran out'] : ['win', rivalName + ' ran out of time']
}

// Charge actual elapsed time, including time spent with a menu open or
// in another tab. The controller starts a turn only after automatic playback.
export class MatchClock {
  remaining = { w: sideTime, b: sideTime }
  running = null
  start(side, now) {
    if (this.running) throw Error('Clock already running')
    this.running = side
    this.since = now
  }
  read(side, now) {
    return Math.max(
      0,
      this.remaining[side] - (this.running === side ? Math.max(0, now - this.since) : 0),
    )
  }
  stop(now) {
    const side = this.running
    if (!side) return
    this.remaining[side] = this.read(side, now)
    this.running = null
    return this.remaining[side] === 0 ? side : null
  }
}
export function clockText(ms) {
  const seconds = Math.ceil(ms / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
