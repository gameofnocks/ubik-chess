import { Chess } from 'chess.js'
import { Worker } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { hash, token } from './login.mjs'
export function requireThat(ok, text = 'Invalid request', status = 400) {
  if (!ok) throw Object.assign(Error(text), { status })
}
export function createRealm(path) {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, alias TEXT UNIQUE, pvp INTEGER DEFAULT 0, cpu INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, player TEXT, expires INTEGER);
 CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, w TEXT, b TEXT, level INTEGER, line TEXT, result TEXT, bonus INTEGER, updated INTEGER);
 CREATE INDEX IF NOT EXISTS whiteGames ON games(w,result);
 CREATE INDEX IF NOT EXISTS blackGames ON games(b,result);`)
  const sql = (q) => db.prepare(q)
  function session(subject) {
    const id = hash(subject)
    const alias =
      ['Orbit', 'Halo', 'Vega', 'Nova', 'Comet', 'Echo'][id.charCodeAt(0) % 6] +
      '-' +
      id.slice(1, 7)
    sql('INSERT OR IGNORE INTO players(id,alias) VALUES(?,?)').run(id, alias)
    const sid = token()
    sql('DELETE FROM sessions WHERE expires<?').run(Date.now())
    sql('INSERT INTO sessions VALUES(?,?,?)').run(hash(sid), id, Date.now() + 7 * 86400000)
    return sid
  }
  function player(sid) {
    return sql('SELECT player FROM sessions WHERE key=? AND expires>?').get(hash(sid), Date.now())
      ?.player
  }
  function logout(sid) {
    sql('DELETE FROM sessions WHERE key=?').run(hash(sid))
  }
  const profile = (id) => sql('SELECT alias,pvp,cpu FROM players WHERE id=?').get(id)
  const active = (id) =>
    sql('SELECT id FROM games WHERE (w=? OR b=?) AND result IS NULL').get(id, id)?.id
  const get = (id) => sql('SELECT * FROM games WHERE id=?').get(id)
  const ai = '@cpu'
  function lobby(id) {
    return {
      me: id ? profile(id) : null,
      active: id ? active(id) : null,
      leaders: sql(
        'SELECT alias,pvp,cpu FROM players WHERE pvp+cpu>0 ORDER BY pvp+cpu DESC,alias LIMIT 12',
      ).all(),
    }
  }
  function create(id, { side, level }) {
    requireThat(!active(id), 'Finish or resign your current match first.', 409)
    requireThat(['w', 'b'].includes(side) && [null, 0, 1, 2].includes(level))
    const game = token(),
      opponent = level === null ? null : ai
    sql("INSERT INTO games VALUES(?,?,?,?,'[]',null,0,?)").run(
      game,
      side === 'w' ? id : opponent,
      side === 'b' ? id : opponent,
      level,
      Date.now(),
    )
    return view(id, game)
  }
  function join(id, game) {
    const row = get(game)
    requireThat(
      row && !row.result && row.level === null && (!row.w || !row.b),
      'Invitation is no longer available.',
      409,
    )
    requireThat(!active(id), 'You already have an active game.', 409)
    sql('UPDATE games SET w=?,b=?,updated=? WHERE id=?').run(
      row.w || id,
      row.b || id,
      Date.now(),
      game,
    )
    return view(id, game)
  }
  function owned(id, game) {
    const row = get(game)
    requireThat(id && row && (row.w === id || row.b === id), 'Match not found.', 404)
    return row
  }
  function position(line) {
    const chess = new Chess()
    for (const m of line) chess.move(m)
    return chess
  }
  // No input from the client determines a winner or award. The game and both
  // balances are written together before another request can observe a result.
  function write(row, line, result) {
    const draw = result === 'draw',
      pvp = row.level === null
    const award = draw ? (pvp ? 5 : 1) : pvp ? 25 : [5, 10, 20][row.level]
    const bonus = !result || result === 'cancel' || row[result] === ai ? 0 : award
    db.exec('BEGIN IMMEDIATE')
    try {
      const change = sql(
        'UPDATE games SET line=?,result=?,bonus=?,updated=? WHERE id=? AND result IS NULL AND line=?',
      ).run(JSON.stringify(line), result, bonus, Date.now(), row.id, row.line)
      requireThat(change.changes === 1, 'The match has changed.', 409)
      if (bonus)
        for (const s of ['w', 'b'])
          if (draw || s === result) {
            sql(
              pvp
                ? 'UPDATE players SET pvp=pvp+? WHERE id=?'
                : 'UPDATE players SET cpu=cpu+? WHERE id=?',
            ).run(bonus, row[s])
          }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function move(id, game, { ply, from, to, promotion }) {
    const row = owned(id, game),
      line = JSON.parse(row.line)
    requireThat(!row.result && row.w && row.b && ply === line.length, 'Match has changed.', 409)
    requireThat(
      [from, to].every((s) => typeof s === 'string' && /^[a-h][1-8]$/.test(s)) &&
        (!promotion || ['q', 'r', 'b', 'n'].includes(promotion)),
    )
    const chess = position(line)
    requireThat(row[chess.turn()] === id, 'Wait for your turn.', 409)
    let m
    try {
      m = chess.move({ from, to, promotion })
    } catch {
      requireThat(false, 'Illegal move.')
    }
    line.push({ from, to, ...(m.promotion ? { promotion: m.promotion } : {}) })
    write(row, line, chess.isCheckmate() ? m.color : chess.isDraw() ? 'draw' : null)
  }
  function resign(id, game) {
    const row = owned(id, game)
    requireThat(!row.result, 'Game over.', 409)
    const line = JSON.parse(row.line)
    const other = row.w === id ? 'b' : 'w'
    write(row, line, !row[other] || line.length < 4 ? 'cancel' : other)
    return view(id, game)
  }
  const running = new Map()
  function schedule(row, line) {
    if (
      row.result ||
      row[line.length % 2 ? 'b' : 'w'] !== ai ||
      running.has(row.id) ||
      running.size >= 3
    )
      return
    const fen = position(line).fen()
    const worker = new Worker(new URL('./bot.mjs', import.meta.url), {
      workerData: [fen, row.level],
    })
    running.set(row.id, worker)
    const timer = setTimeout(() => worker.terminate(), 8000)
    worker.once('message', (m) => {
      try {
        move(ai, row.id, { ...m, ply: line.length })
      } catch (e) {
        if (!e.status) console.error('AI turn failed')
      }
    })
    worker.once('error', () => console.error('AI worker failed'))
    worker.once('exit', () => {
      clearTimeout(timer)
      running.delete(row.id)
    })
  }
  function view(id, game) {
    const row = owned(id, game),
      line = JSON.parse(row.line),
      side = row.w === id ? 'w' : 'b',
      other = side === 'w' ? 'b' : 'w'
    schedule(row, line)
    return {
      id: row.id,
      side,
      line,
      level: row.level,
      waiting: !row[other],
      opponent: row[other] === ai ? (other === 'w' ? 'UBIK' : 'AIXBT') : profile(row[other])?.alias,
      venue: row.level === null ? 0 : other === 'w' ? 0 : 1,
      result: row.result,
      points: row.result === side || row.result === 'draw' ? row.bonus : 0,
    }
  }
  return {
    session,
    player,
    logout,
    lobby,
    create,
    join,
    move,
    resign,
    view,
    close: () => {
      for (const worker of running.values()) worker.terminate()
      db.close()
    },
  }
}
