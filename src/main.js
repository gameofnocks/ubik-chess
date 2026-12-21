import { drawCup, pairing, settle, MatchClock, rounds, timeoutResult } from './knockout.js'
import { showBracket, paintClocks, clockMarkup } from './knockout-ui.js'
import { ambience, weather } from './atmosphere.js'
import { rivals, players } from './opponents.js'
import { decodeWorld } from './world.js'
import { createMapUI } from './map-ui.js'
import { roles, sequences, speeds, clip, sample } from './battles.js'
import { api, onlinePanel } from './online.js'
import { loadActors } from './cast.js'
import { display } from './showroom.js'
import { Chess } from 'chess.js'
import { createScene } from './scene.js'
async function boot() {
  const $ = (id) => document.getElementById(id)
  const icons = {
    pieces: 'M4 20h16v2H4z M6 18c0-5 5-6 6-10l-5 4-3-2 2-4 4-3V1l3 2 2-1c4 3 5 10 4 16z M9 7h.2',
    sound: 'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 5q7 7 0 14',
    mute: 'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
    full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    exit: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
    view: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5m-9 5v10',
    grid: 'M4 4H20V20H4Z M4 12h16M12 4v16',
    undo: 'M9 4 3 10l6 6 M3 10h10q8 0 8 7v2',
    flip: 'M3 9a9.5 9.5 0 0 1 17-3l1 2 M21 3v5h-5M21 15A9.5 9.5 0 0 1 4 18l-1-2 M3 21v-5h5',
    history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6 M12 7v5l3 2',
    close: 'M6 6l12 12M6 18 18 6',
    tick: 'm4 12 5 5L20 6',
  }
  function svg(key) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[key] + '"/></svg>'
  }
  function control(id, label, icon = id) {
    $(id).innerHTML = svg(icon)
    $(id).title = label
    $(id).setAttribute('aria-label', label)
  }
  const glyphs = {
    p: 'M8 36Q8 30 14 28 Q18 25 18 21 Q11 15 18 11 A5 5 0 1 1 27 11 Q34 15 27 21 Q27 25 31 28 Q37 30 37 36Z',
    r: 'M8 38V34L12 30V17L8 13V6H14V10H19V6H26V10H31V6H37V13L33 17V30L37 34V38Z M12 17H33M12 30H33M8 34H37',
    b: 'M8 37 Q12 33 19 32L17 29Q7 23 14 15L20 9 A3 3 0 1 1 25 9L31 15Q38 23 28 29L26 32Q33 33 37 37Z M16 28H29M18 32H27 M22 14V23M18 18H26',
    n: 'M8 38Q9 30 20 24L21 19L13 24L7 22L8 16L15 10L15 5L21 8L24 5L25 9Q38 12 37 38Z M14 16L16 15 M26 14Q33 20 32 33 M9 34H37',
    q: 'M9 33 5 12 15 23 13 9 20 21 22.5 6 25 21 32 9 30 23 40 12 36 33 37 38H8Z M9 32Q22 28 36 32 M9 35H36 M3 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M11 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M20.5 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M30 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M38 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    k: 'M20 3H25V7H29V11H25V14Q31 15 28 20 Q39 12 40 23 Q40 28 35 32V38H10V32 Q5 28 5 23 Q6 12 17 20 Q14 15 20 14V11H16V7H20Z M17 20L22.5 29 28 20 M10 32Q22 26 35 32M10 35Q22 30 35 35',
  }
  const pieceNames = { p: 'pawn', k: 'king', q: 'queen', b: 'bishop', r: 'rook', n: 'knight' }
  const score = ambience(),
    skyEffect = weather($('weather'))
  let audio,
    enabled = true
  function initAudio() {
    if (!enabled || !window.AudioContext) return
    audio ??= new AudioContext()
    if (audio.state == 'suspended') audio.resume()
  }
  function strike(s, capture = false, check = false, quiet = false, technique = '') {
    if (!audio || !enabled) return
    let n = [0, 3, 5, 7, 10, 12, 15, 17][s.charCodeAt(0) - 97]
    const f = 110 * 2 ** (n / 12)
    function note(hz, v, delay, duration, wave = 'sine', drop = 1) {
      const o = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime + delay
      o.type = wave
      o.frequency.setValueAtTime(hz, t)
      o.frequency.exponentialRampToValueAtTime(hz * drop, t + duration)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(v, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
      o.connect(gain)
      gain.connect(audio.destination)
      o.start(t)
      o.stop(t + duration + 0.01)
    }
    if (quiet) {
      note(f * 2, 0.049, 0, 0.4)
      return
    }
    note(690, 0.089, 0, 0.089, 'triangle', 0.28)
    note(f / 2, 0.147, 0.01, 1.66)
    note(f, 0.084, 0.013, 0.93)
    note(f * 2, 0.032, 0.12, 1.25)
    if (capture) {
      note(157, 0.18, 0.035, 0.59, 'sine', 0.22)
      note(f * 1.5, 0.065, 0.17, 1.5)
    }
    if (technique) {
      const high = technique[0] === 'w'
      const root = high ? 293.66 : 207.65
      const tones = {
        p: [1, 1.5],
        n: [1, 2, 1.5],
        r: [0.25, 0.375, 0.5],
        b: [2, 3, 4],
        q: [2, 2.5, 3, 4, 5],
        k: [0.5, 1, 1.5, 2],
      }
      const steps = tones[technique[1]].slice()
      if (!high) steps.reverse()
      steps.forEach((v, i) =>
        note(root * v, 0.046, 0.054 * i, 0.49, high ? 'sine' : 'triangle', high ? 1.004 : 0.68),
      )
    }
    if (check) {
      note(f * 1.5, 0.09, 0.26, 1)
      note(2 * f, 0.08, 0.42, 1.5)
    }
  }
  const modal = $('modal'),
    panel = $('panel')
  function openPanel(heading, html) {
    $('heading').textContent = heading
    panel.innerHTML = html
    if (!modal.open) modal.showModal()
  }
  $('close').onclick = () => modal.close()
  modal.onclick = (e) => {
    if (e.target === modal) {
      let r = modal.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        modal.close()
    }
  }
  let board,
    flat = false
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  try {
    const [worldModel] = await Promise.all([
      decodeWorld($('ubikistan').textContent),
      loadActors(),
      document.fonts.load('500 156px Inter', 'abcdefgh12345678').catch(() => []),
    ])
    board = createScene($('scene'), worldModel)
  } catch (err) {
    console.warn(err)
    flat = true
    $('view').hidden = true
  }
  const game = new Chess(),
    levels = ['Easy', 'Medium', 'Hard'],
    venues = rivals.map((r) => r.venue)
  let cup = null,
    clock = null,
    clockTimer,
    turnTimer
  let opponent = null,
    tour = false,
    mode = 0,
    level = 1,
    human = 'w',
    reverse = false,
    locationId = 0,
    selection = null,
    targets = [],
    records = [],
    job = null,
    drag = null,
    overTimer
  const colorName = (c) => (c == 'w' ? 'UBIK' : 'AIXBT')
  let online = null,
    sending = false,
    poll = null,
    realmUI,
    networkEpoch = 0
  let battleSpeed = 'Full',
    screening = false,
    army = 'w'
  try {
    const v = localStorage.getItem('ubik.battles')
    if (speeds.includes(v)) battleSpeed = v
  } catch {}
  const speedBar = () =>
    '<div class="row battleChoices">' +
    speeds
      .map(
        (x) =>
          '<button data-pace="' +
          x +
          '" class="choice ' +
          (battleSpeed === x ? 'chosen' : '') +
          '" aria-pressed="' +
          (x === battleSpeed) +
          '">' +
          x +
          '</button>',
      )
      .join('') +
    '</div>'
  function wireSpeed() {
    const buttons = panel.querySelectorAll('[data-pace]')
    for (const button of buttons)
      button.onclick = () => {
        battleSpeed = button.dataset.pace
        try {
          localStorage.setItem('ubik.battles', battleSpeed)
        } catch {}
        for (const b of buttons) {
          b.classList.toggle('chosen', b === button)
          b.setAttribute('aria-pressed', String(b === button))
        }
      }
  }
  function canWatch() {
    return (
      !cup &&
      board &&
      !screening &&
      !board.busy() &&
      !flying &&
      !job &&
      !sending &&
      !drag &&
      !aiTurn()
    )
  }
  function replayAt(i, back) {
    if (!canWatch()) {
      gallery()
      return
    }
    const m = records[i]
    if (!m) return
    showClip(clip(m, records.slice(0, i + 1), 'Full', true), back)
  }
  function gallery() {
    const last = records.findLastIndex((m) => m.captured || m.san.endsWith('#'))
    const ready = canWatch()
    const rows = Object.keys(roles)
      .map(
        (type) =>
          '<button class="reel" data-reel="' +
          type +
          '" ' +
          (!ready ? 'disabled' : '') +
          '><svg viewBox="0 0 45 45"><path d="' +
          glyphs[type] +
          '"/></svg><span><small>' +
          roles[type] +
          '</small>' +
          sequences[army][type] +
          '</span><i></i></button>',
      )
      .join('')
    openPanel(
      'Battles',
      '<div id="gallery" class="team-' +
        army +
        '">' +
        '<div class="cap">Battle speed</div>' +
        speedBar() +
        (reducedMotion.matches
          ? '<p class="fine">Reduced motion is on. Only previews and replays animate.</p>'
          : '') +
        (last >= 0
          ? '<button class="lastClip" id="latest" ' +
            (!ready ? 'disabled' : '') +
            '><i></i> Replay last battle <b>' +
            records[last].san +
            '</b></button>'
          : '') +
        '<div class="library"><div class="cap">Finisher gallery</div><div class="teams">' +
        ['w', 'b']
          .map(
            (s) =>
              '<button data-side="' +
              s +
              '" aria-pressed="' +
              (s === army) +
              '">' +
              colorName(s) +
              '</button>',
          )
          .join('') +
        '</div></div>' +
        '<div class="reels">' +
        rows +
        '</div><button class="reel endReel" data-reel="mate" ' +
        (!ready ? 'disabled' : '') +
        '><svg viewBox="0 0 45 45"><path d="' +
        glyphs.k +
        '"/></svg><span><small>Checkmate</small>The fallen crown</span><i></i></button>' +
        (!ready ? '<p class="fine">Previews will be available on your next turn.</p>' : '') +
        '</div>',
    )
    wireSpeed()
    panel.querySelectorAll('[data-side]').forEach(
      (el) =>
        (el.onclick = () => {
          army = el.dataset.side
          gallery()
        }),
    )
    panel.querySelectorAll('[data-reel]').forEach(
      (el) =>
        (el.onclick = () => {
          if (!canWatch()) {
            gallery()
            return
          }
          const role = el.dataset.reel,
            m = sample(army, role)
          const take = clip(m, role === 'p' ? [m] : [], 'Full', true)
          showClip(take, gallery)
        }),
    )
    if ($('latest')) $('latest').onclick = () => replayAt(last, gallery)
    if (!ready) {
      const section = $('gallery')
      function enableReplays() {
        if (!modal.open || !section.isConnected) return
        if (canWatch()) gallery()
        else setTimeout(enableReplays, 330)
      }
      setTimeout(enableReplays, 330)
    }
  }
  function showClip(m, after) {
    if (!m || !board) return
    initAudio()
    const fromIntro = intro,
      wasFlat = flat
    const oldSelection = selection
    screening = true
    modal.close()
    $('film').style.setProperty('--spill', 0)
    $('film').hidden = false
    document.body.classList.add('cinema')
    $('film').className = 'team-' + m.color
    $('filmTeam').textContent =
      (m.manual ? 'REPLAY  /  ' : '') +
      colorName(m.color) +
      '   ·   ' +
      roles[m.promotion || m.piece]
    $('filmTitle').textContent = m.captured
      ? sequences[m.color][m.promotion || m.piece]
      : 'Checkmate'
    const subtitle =
      m.secret === 'passage'
        ? 'Hidden passage'
        : m.secret === 'coronation'
          ? 'A crown for a pawn'
          : m.trap
            ? 'Trapdoor'
            : ''
    $('filmMove').textContent = [m.san, subtitle].filter(Boolean).join('   ·   ')
    $('filmProgress').style.transform = 'scaleX(0)'
    $('pauseFilm').hidden = $('rateFilm').hidden = !m.manual
    let paused = false,
      rate = 1,
      skipped = false
    $('pauseFilm').textContent = 'Pause'
    $('rateFilm').textContent = '1×'
    $('pauseFilm').onclick = () => {
      paused = !paused
      board.rate(paused ? 0 : rate)
      $('pauseFilm').textContent = paused ? 'Resume' : 'Pause'
    }
    $('rateFilm').onclick = () => {
      rate = rate === 1 ? 0.5 : rate === 0.5 ? 2 : 1
      $('rateFilm').textContent = rate + '×'
      if (!paused) board.rate(rate)
    }
    $('endFilm').textContent = m.manual ? 'Close' : 'Skip'
    $('endFilm').onclick = () => {
      skipped = true
      board.finish()
    }
    m.impact = (verdict) => {
      if (!skipped) strike(m.to, true, !!verdict, false, m.color + (m.promotion || m.piece))
    }
    m.verdict = () => {
      $('filmTitle').textContent = 'The fallen crown'
      $('filmTeam').textContent = colorName(m.color) + '   ·   Checkmate'
      $('filmMove').textContent = m.san
    }
    m.progress = (v) => {
      $('filmProgress').style.transform = 'scaleX(' + v + ')'
    }
    m.done = () => {
      screening = false
      document.body.classList.remove('cinema')
      $('film').hidden = true
      selection = oldSelection
      flat = wasFlat
      if (fromIntro) {
        board.update(game.board().flat().filter(Boolean), false)
        board.preview()
      } else draw()
      after?.()
    }
    flat = false
    $('scene').hidden = false
    $('flat').hidden = true
    showWorld()
    board.fly(0, () => {})
    const flip = m.manual && fromIntro ? false : reverse
    const position = (fen) => new Chess(fen).board().flat().filter(Boolean)
    board.update(position(m.before), flip)
    board.marks([])
    board.update(position(m.after), flip, m)
    strike(m.from, false, false, true)
  }
  function present(m, done) {
    const movie = !flat && !modal.open && !reducedMotion.matches && clip(m, records, battleSpeed)
    if (movie) {
      showClip(movie, done)
      return
    }
    draw({ ...m, off: !!m.captured })
    strike(m.to, !!m.captured, game.inCheck())
    done?.()
  }
  function replayButton() {
    if (!board || !records.some((m) => m.captured || m.san.endsWith('#'))) return
    const button = document.createElement('button')
    button.className = 'venue'
    button.textContent = 'Replay last battle'
    const idx = records.findLastIndex((m) => m.captured || m.san.endsWith('#'))
    button.onclick = () =>
      replayAt(idx, () => {
        $('history').click()
      })
    panel.append(button)
  }
  function environment() {
    skyEffect(!intro && !flat && !flying ? locationId : null)
    if (enabled && audio && !intro && !flying) score.start(audio, locationId)
    else score.stop()
  }
  function venue(id) {
    locationId = id
    board?.location(id)
    showWorld()
    $('venue').textContent = venues[id]
    document.body.classList.toggle('lake', !!id)
  }
  function nameOfWinner(state) {
    return state.result === 'cancel'
      ? 'Match cancelled'
      : state.result === 'draw'
        ? 'Draw'
        : state.result === state.side
          ? 'You win'
          : 'You lost'
  }
  function onlineStatus() {
    if (!online) return
    $('undo').disabled = true
    $('light').className = game.turn() === 'b' ? 'black' : ''
    $('state').textContent = online.result
      ? nameOfWinner(online)
      : online.waiting
        ? 'Waiting for player'
        : (game.inCheck() ? 'Check · ' : '') +
          (game.turn() === human ? 'Your move' : 'Opponent to move')
    $('info').textContent = online.result
      ? '+' + online.points + ' pts'
      : online.waiting
        ? 'Open Realm for your link'
        : colorName(human) +
          ' vs ' +
          online.opponent +
          ' · ' +
          (online.level === null ? 'Online' : levels[online.level])
  }
  function finishOnline() {
    clearTimeout(poll)
    overTimer = setTimeout(
      () => {
        if (!online?.result || modal.open) return
        openPanel(
          nameOfWinner(online),
          '<p>' +
            (result()?.[1] || 'Match ended') +
            ' · +' +
            online.points +
            ' pts</p><button class="primary" id="standings">Leaderboard</button>',
        )
        $('standings').onclick = realmUI.open
        replayButton()
      },
      board?.busy() ? 2550 : 150,
    )
  }
  function updateMatch(next) {
    const wasWaiting = online.waiting
    online = next
    if (wasWaiting && !next.waiting && $('inviteUrl')) modal.close()
    let last
    for (const m of next.line.slice(records.length)) {
      last = game.move(m)
      records.push(last)
    }
    if (last) {
      selection = null
      targets = []
      present(last, () => {
        onlineStatus()
        if (next.result) finishOnline()
      })
    } else {
      onlineStatus()
      if (next.result) finishOnline()
    }
  }
  async function sync(m) {
    if (!online || online.result || sending) return
    clearTimeout(poll)
    if (!m && (screening || flying || (!flat && board.busy()))) {
      poll = setTimeout(() => sync(), 300)
      return
    }
    const epoch = networkEpoch
    sending = true
    try {
      const data = m
        ? await api('move', {
            id: online.id,
            ply: records.length,
            from: m.from,
            to: m.to,
            promotion: m.promotion,
          })
        : await api('game?id=' + online.id)
      if (epoch === networkEpoch) updateMatch(data)
    } catch (error) {
      if (epoch === networkEpoch) $('info').textContent = error.message + ' · Retrying'
    } finally {
      if (epoch === networkEpoch) {
        sending = false
        if (online && !online.result) poll = setTimeout(() => sync(), 950)
      }
    }
  }
  function startOnline(state) {
    if (cup) return
    initAudio()
    cancel()
    modal.close()
    online = state
    opponent = null
    tour = false
    mode = 1
    human = state.side
    reverse = human === 'b'
    selection = null
    targets = []
    records = []
    drag = null
    intro = false
    flying = false
    flat = !board
    document.body.classList.remove('intro', 'flying')
    $('launch').hidden = true
    $('place').disabled = true
    game.reset()
    for (const m of state.line) records.push(game.move(m))
    venue(state.venue)
    board?.fly(0, () => {})
    draw()
    environment()
    if (state.waiting) realmUI.waiting(state)
    if (state.result) finishOnline()
    else if (!state.waiting && state.line.length === 0 && board && !reducedMotion.matches)
      startFlight()
    else sync()
  }
  const aiTurn = () => !mode && game.turn() != human && !game.isGameOver()
  const aiURL = URL.createObjectURL(
    new Blob([JSON.parse($('worker').textContent)], { type: 'text/javascript' }),
  )
  function cancel() {
    clearTimeout(poll)
    networkEpoch++
    sending = false
    if (job) {
      job.worker?.terminate()
      clearTimeout(job.timer)
      job = null
    }
    clearTimeout(overTimer)
  }
  function computer() {
    if (online || !aiTurn() || job) return
    const token = (job = {}),
      start = performance.now()
    function respond(move) {
      if (job !== token) return
      token.worker?.terminate()
      clearTimeout(token.timer)
      token.timer = setTimeout(
        () => {
          if (job === token) {
            job = null
            play(move)
          }
        },
        Math.max(0, 830 + level * 110 - (performance.now() - start)),
      )
    }
    function fallback() {
      const a = game.moves({ verbose: true })
      respond(a.find((x) => x.captured) || a[Math.floor(Math.random() * a.length)])
    }
    token.timer = setTimeout(fallback, 4500)
    try {
      token.worker = new Worker(aiURL)
      token.worker.onmessage = ({ data }) => respond(data)
      token.worker.onerror = fallback
      token.worker.postMessage([game.fen(), level, opponent])
    } catch {
      fallback()
    }
  }
  function result() {
    if (game.isCheckmate())
      return [
        (opponent !== null
          ? game.turn() === human
            ? players[opponent].name
            : 'You'
          : game.turn() == 'w'
            ? 'AIXBT'
            : 'UBIK') + (opponent !== null && game.turn() !== human ? ' win' : ' wins'),
        'Checkmate',
      ]
    if (game.isDraw())
      return [
        'Draw',
        game.isStalemate()
          ? 'Stalemate'
          : game.isInsufficientMaterial()
            ? 'Insufficient material'
            : game.isThreefoldRepetition()
              ? 'Threefold repetition'
              : 'Fifty-move rule',
      ]
  }
  function highlight() {
    const list = [],
      last = records.at(-1)
    if (last) list.push([last.from, 'last'], [last.to, 'last'])
    if (game.inCheck())
      list.push([
        game
          .board()
          .flat()
          .find((p) => p?.type == 'k' && p.color == game.turn()).square,
        'check',
      ])
    if (selection) list.push([selection, 'selected'], [selection, 'ring'])
    for (const m of targets) list.push([m.to, m.captured ? 'ring' : 'dot'])
    if (flat) {
      for (const node of $('flat').children)
        node.classList.remove('last', 'check', 'selected', 'ring', 'dot')
      for (const [s, k] of list) $(s).classList.add(k)
    } else board.marks(list)
  }
  function draw(move) {
    showWorld()
    $('flat').hidden = !flat
    $('scene').hidden = flat
    control('view', flat ? '3D view' : 'Overhead view', flat ? 'view' : 'grid')
    if (flat) {
      $('flat').innerHTML = ''
      for (let i = 0; i < 64; i++) {
        let n = reverse ? 63 - i : i,
          s = 'abcdefgh'[n % 8] + (8 - (n >> 3)),
          p = game.get(s)
        const d = document.createElement('div')
        d.id = s
        d.className = 'cell ' + (((n % 8) + (n >> 3)) % 2 ? 'dark ' : '') + (p?.color || '')
        d.setAttribute(
          'aria-label',
          s + (p ? ' ' + colorName(p.color) + ' ' + pieceNames[p.type] : ''),
        )
        d.innerHTML =
          (p ? '<svg viewBox="0 0 45 45"><path d="' + glyphs[p.type] + '"/></svg>' : '') +
          (i % 8 ? '' : '<small>' + s[1] + '</small>') +
          (i < 56 ? '' : '<small class="file">' + s[0] + '</small>')
        $('flat').append(d)
      }
    } else
      board.update(
        game.board().flat().filter(Boolean),
        reverse,
        reducedMotion.matches ? null : move,
      )
    highlight()
    const end = result()
    $('state').textContent = end
      ? end[0]
      : (game.inCheck() ? 'Check · ' : '') +
        (mode
          ? colorName(game.turn()) + ' to move'
          : aiTurn()
            ? (players[opponent]?.name || colorName(game.turn())) + ' thinking…'
            : 'Your move')
    $('light').className = (game.turn() == 'b' ? 'black ' : '') + (aiTurn() ? 'busy' : '')
    $('info').textContent = end
      ? end[1]
      : mode
        ? 'Local game  ·  Move ' + game.moveNumber()
        : opponent !== null
          ? colorName(human) +
            ' vs ' +
            players[opponent].name +
            (players[opponent].sheet
              ? tour
                ? ' · Open'
                : ' · Practice'
              : ' · Lv ' + (opponent + 1))
          : colorName(human) +
            ' vs ' +
            colorName(human == 'w' ? 'b' : 'w') +
            '  ·  ' +
            levels[level]
    $('playerFile').hidden = opponent === null
    if (opponent !== null) {
      const face = $('playerFile').firstElementChild
      mapUI.portrait(face, players[opponent])
    }
    if (cup) {
      $('state').textContent =
        cup.phase === 'live'
          ? (game.inCheck() ? 'Check · ' : '') +
            (game.turn() === human ? 'Your move' : 'Thinking…') +
            ' · ' +
            rounds[cup.round]
          : cup.phase === 'out'
            ? 'Knocked out'
            : cup.phase === 'champion'
              ? 'Champion'
              : cup.rematch
                ? 'Draw · Rematch'
                : 'You advance'
    }
    $('undo').disabled = !!cup || records.length < (!mode && human == 'b' ? 2 : 1)
    onlineStatus()
  }
  function select(s) {
    selection = s
    targets = s ? game.moves({ square: s, verbose: true }) : []
    highlight()
    if (s) strike(s, false, false, true)
  }
  function play(m) {
    if (online) {
      sync(m)
      return
    }
    if (cup) {
      if (cup.phase !== 'live' || clock.running !== game.turn()) return
      const now = performance.now()
      const flagged = clock.stop(now)
      if (flagged) return flagFall(flagged)
      paintClocks(clock, human, now)
    }
    const move = game.move(m)
    shine = performance.now()
    records.push(move)
    selection = null
    targets = []
    present(move, () => {
      if (cup) return beginTurn()
      const end = result()
      const conquered = tour && game.isCheckmate() && game.turn() !== human
      const count = conquered ? mapUI.record(opponent) : 0
      if (end)
        overTimer = setTimeout(
          () => {
            if (modal.open) return
            openPanel(
              end[0],
              '<p>' +
                end[1] +
                ' · ' +
                Math.ceil(records.length / 2) +
                ' moves</p>' +
                (conquered ? '<p>' + count + '</p>' : '') +
                '<button class="primary" id="again">Play again</button><button class="venue" id="returnMap">Return to map</button>',
            )
            $('again').onclick = () => reset(mode, level, human, opponent, tour)
            $('returnMap').onclick = () =>
              enterMap(conquered ? mapUI.next() : (opponent ?? locationId))
            replayButton()
          },
          board?.busy() ? 760 : 185,
        )
      else computer()
    })
  }
  function submit(s) {
    let m = targets.find((a) => a.to == s)
    if (!m) return false
    if (m.promotion) {
      openPanel(
        'Promotion',
        '<div class="row">' +
          ['q', 'r', 'b', 'n']
            .map(
              (t) => '<button class="choice" data-type="' + t + '">' + pieceNames[t] + '</button>',
            )
            .join('') +
          '</div>',
      )
      panel.querySelectorAll('button').forEach(
        (b) =>
          (b.onclick = () => {
            modal.close()
            play({ from: selection, to: s, promotion: b.dataset.type })
          }),
      )
    } else play(m)
    return true
  }
  function reset(a, b, c, idx = null, campaign = false) {
    opponent = idx
    tour = campaign
    cancel()
    modal.close()
    online = null
    mode = a
    level = b
    human = c
    reverse = !mode && human == 'b'
    records = []
    selection = null
    targets = []
    game.reset()
    if (!mode) venue(players[idx]?.arena ?? (human === 'w' ? 1 : 0))
    startFlight()
  }
  function pick(e, base = false) {
    if (!flat) return board.pick(e.clientX, e.clientY, base)
    return document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell')?.id
  }
  let intro = true,
    flying = false
  const table = $('table')
  function showWorld() {
    document.body.classList.toggle('world', !flat && !!board)
  }
  function startFlight() {
    const overhead = flat,
      first = intro
    intro = false
    $('place').disabled = !!online
    score.stop()
    skyEffect(null)
    document.body.classList.remove('intro')
    $('launch').hidden = true
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!board || reduced) {
      board?.fly(0, () => {})
      environment()
      draw()
      beginTurn()
      return
    }
    const photo = $('arrival').querySelector('img')
    photo.hidden = opponent === null
    if (!photo.hidden) mapUI.portrait(photo, players[opponent])
    $('arrival').querySelector('small').textContent =
      opponent === null ? 'Ubikistan' : 'vs ' + players[opponent].name
    $('arrival').querySelector('h2').textContent = venues[locationId]
    flying = true
    flat = false
    draw()
    document.body.classList.add('flying')
    $('skip').hidden = false
    if (enabled && audio) {
      const bus = audio.createGain(),
        now = audio.currentTime
      bus.connect(audio.destination)
      bus.gain.setValueAtTime(0.0001, now)
      bus.gain.linearRampToValueAtTime(0.043, now + 1.5)
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 3.75)
      for (const f of [55, 82.4, 110, 164.81, 220.3]) {
        const osc = audio.createOscillator()
        osc.frequency.value = f
        osc.connect(bus)
        osc.start()
        osc.stop(now + 3.8)
      }
      $('skip').onclick = () => {
        bus.disconnect()
        board.skip()
      }
    } else $('skip').onclick = () => board.skip()
    board.fly(first ? 4800 : 3900, () => {
      flying = false
      flat = overhead
      environment()
      document.body.classList.remove('flying')
      $('skip').hidden = true
      draw()
      if (online) sync()
      else beginTurn()
    })
  }
  const mapUI = createMapUI({
    board,
    venue,
    openPanel,
    start: (i, campaign) => {
      initAudio()
      reset(0, Math.min(2, Math.floor(i / 6)), players[i].side === 'w' ? 'b' : 'w', i, campaign)
    },
  })
  function enterMap(i) {
    if (cup) clearCup()
    cancel()
    modal.close()
    intro = true
    environment()
    flat = !board
    online = null
    mode = 0
    human = 'w'
    opponent = null
    tour = false
    selection = null
    records = []
    targets = []
    drag = null
    reverse = false
    game.reset()
    $('launch').hidden = false
    document.body.classList.add('intro')
    document.body.classList.toggle('no3d', !board)
    $('place').disabled = true
    board?.recenter()
    mapUI.choose(i)
    draw()
    board?.preview()
  }

  // Tournament time runs during decisions, including promotion and menus.
  // Never start the next clock before the board accepts input again.
  function beginTurn() {
    if (!cup) return computer()
    if (cup.phase !== 'live') return
    if (!flat && board.busy()) {
      turnTimer = setTimeout(beginTurn, 30)
      return
    }
    const end = result()
    if (end)
      return finishRound(
        !game.isCheckmate() ? 'draw' : game.turn() === human ? 'loss' : 'win',
        end[1],
      )
    clock.start(game.turn(), performance.now())
    tickClock()
    computer()
  }
  function tickClock() {
    if (!clock?.running) return
    const now = performance.now()
    const active = clock.running
    if (clock.read(active, now) === 0) return flagFall(active)
    paintClocks(clock, human, now)
  }
  function flagFall(side) {
    finishRound(...timeoutResult(game, side, human, players[opponent].name))
  }
  function stopClocks() {
    clearInterval(clockTimer)
    clearTimeout(turnTimer)
    if (clock) {
      const now = performance.now()
      clock.stop(now)
      paintClocks(clock, human, now)
    }
  }
  function clearCup() {
    stopClocks()
    cup = clock = null
    document.body.classList.remove('knockout')
    $('cupMenu').hidden = $('matchClocks').hidden = true
    $('matchClocks').replaceChildren()
  }
  function finishRound(outcome, reason) {
    if (cup?.phase !== 'live') return
    stopClocks()
    cancel()
    selection = drag = null
    targets = []
    settle(cup, outcome, reason)
    modal.close()
    document.querySelector('.portraitView[open]')?.close()
    draw()
    openCup(cup)
  }
  function playRound(field) {
    initAudio()
    cup = field
    cup.phase = 'live'
    const match = pairing(cup)
    clock = new MatchClock()
    document.body.classList.add('knockout')
    $('cupMenu').hidden = $('matchClocks').hidden = false
    $('matchClocks').innerHTML = clockMarkup(match.human, match.opponent)
    clockTimer = setInterval(tickClock, 125)
    drag = null
    reset(0, 2, match.human, match.opponent, false)
  }
  function openCup(field) {
    showBracket(field, {
      openPanel,
      portrait: mapUI.portrait,
      clock,
      start: () => playRound(field),
      resume: () => modal.close(),
      shuffle: () => openCup(drawCup()),
      leave: () => enterMap(),
      resign: () => {
        openPanel(
          'Resign?',
          '<p>Resigning ends your knockout run. Your clock is still running.</p><button class="primary" id="keepPlaying">Resume game</button><button class="venue" id="resignCup">Resign tournament</button>',
        )
        $('keepPlaying').onclick = () => modal.close()
        $('resignCup').onclick = () => finishRound('loss', 'Resigned')
      },
    })
  }
  $('knockout').onclick = () => openCup(drawCup())
  $('cupMenu').onclick = () => openCup(cup)
  $('playerFile').onclick = () => mapUI.dossier(opponent)
  $('demo').onclick = gallery
  $('battles').onclick = gallery
  $('demo').hidden = $('battles').hidden = !board
  $('configure').onclick = () => $('new').click()

  table.onpointerdown = (e) => {
    if (
      intro ||
      (cup && (cup.phase !== 'live' || clock.running !== human)) ||
      screening ||
      flying ||
      (!flat && board.busy()) ||
      !e.isPrimary ||
      e.button !== 0 ||
      (online && (online.waiting || online.result || sending || game.turn() !== human)) ||
      aiTurn() ||
      game.isGameOver()
    )
      return
    initAudio()
    let s = pick(e),
      ground = pick(e, true)
    if (
      selection &&
      (submit(s) ||
        (s != ground && s != selection && game.get(s)?.color != game.turn() && submit(ground)))
    )
      return
    if (!s || game.get(s)?.color != game.turn()) {
      select(null)
      return
    }
    drag = { s, x: e.clientX, y: e.clientY, same: selection === s }
    table.setPointerCapture(e.pointerId)
    if (!drag.same) select(s)
  }
  table.onpointermove = (e) => {
    if (intro || screening || flying || (!flat && board.busy()) || !e.isPrimary) return
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      drag.moved = true
      if (flat) {
        const icon = $(drag.s).querySelector('svg')
        icon.style.transform =
          'translate(' + (e.clientX - drag.x) + 'px,' + (e.clientY - drag.y) + 'px)'
        icon.style.zIndex = 5
        icon.style.pointerEvents = 'none'
      } else board.drag(drag.s, e.clientX, e.clientY)
    }
    if (e.pointerType == 'mouse') {
      let s = pick(e)
      if (!flat)
        board.point(
          drag
            ? pick(e, true)
            : !job && ((s && game.get(s)?.color == game.turn()) || targets.some((a) => a.to == s))
              ? s
              : null,
        )
      table.style.cursor = drag
        ? 'grabbing'
        : s && !job && (game.get(s)?.color == game.turn() || targets.some((a) => a.to == s))
          ? 'pointer'
          : 'default'
    }
  }
  table.onpointerleave = () => board?.point(null)
  table.onpointerup = (e) => {
    if (!e.isPrimary || !drag) return
    const d = drag
    drag = null
    if (d.moved) {
      const s = pick(e, true)
      draw()
      if (s != d.s && !submit(s)) select(null)
    } else if (d.same) select(null)
    table.style.cursor = 'default'
  }
  table.onpointercancel = () => {
    drag = null
    draw()
  }
  $('flip').onclick = () => {
    reverse = !reverse
    draw()
  }
  $('undo').onclick = () => {
    if ($('undo').disabled) return
    cancel()
    do {
      game.undo()
      records.pop()
    } while (!mode && game.turn() != human && records.length)
    selection = null
    targets = []
    draw()
  }
  $('history').onclick = () => {
    const watch = !!board && !cup
    function item(i) {
      const m = records[i]
      if (m && watch && (m.captured || m.san.endsWith('#')))
        return (
          '<button class="watchMove" data-clip="' +
          i +
          '" aria-label="Replay ' +
          m.san +
          '">' +
          m.san +
          ' <i></i></button>'
        )
      return '<span>' + (m?.san || '') + '</span>'
    }
    let html = '<div class="moves">'
    for (let i = 0; i < records.length; i += 2)
      html +=
        '<div class="move"><span>' + (i / 2 + 1) + '.</span>' + item(i) + item(i + 1) + '</div>'
    openPanel(
      'Move history',
      records.length ? html + '</div>' : '<p>Make a move to start the score sheet.</p>',
    )
    panel
      .querySelectorAll('[data-clip]')
      .forEach(
        (btn) => (btn.onclick = () => replayAt(+btn.dataset.clip, () => $('history').click())),
      )
    if (records.length) panel.firstChild.scrollTop = panel.firstChild.scrollHeight
  }
  $('new').onclick = () => {
    if (cup) return openCup(cup)
    if (online && !online.result) {
      realmUI.open()
      return
    }
    const options = [online ? 0 : mode, level, human == 'w' ? 0 : 1]
    function choices() {
      const groups = [
        ['Opponent', 'Computer', 'Local player'],
        ['Difficulty', ...levels],
        ['Play as', 'UBIK', 'AIXBT', 'Random'],
      ]
      openPanel(
        'New game',
        (intro
          ? ''
          : '<button id="openMap" class="venue chosen">Choose on the Ubikistan map →</button>') +
          groups
            .map(([label, ...vals], i) =>
              i && options[0]
                ? ''
                : '<h3>' +
                  label +
                  '</h3><div class="row">' +
                  vals
                    .map(
                      (v, j) =>
                        '<button data-group="' +
                        i +
                        '" data-index="' +
                        j +
                        '" class="choice ' +
                        (j == options[i] ? 'chosen' : '') +
                        '">' +
                        v +
                        '</button>',
                    )
                    .join('') +
                  '</div>',
            )
            .join('') +
          (options[0]
            ? '<div class="venueNote">Choose a location on the board</div>'
            : '<div class="venueNote">' +
              [
                'vs AIXBT · Cooling Lakes',
                'vs UBIK · Quiet Pavilions',
                'Your opponent chooses the venue',
              ][options[2]] +
              '</div>') +
          (board ? '<h3>Battle speed</h3>' + speedBar() : '') +
          '<button class="primary" id="start">Start game</button><div class="version">UBIK CHESS v' +
          document.querySelector('meta[name="application-version"]').content +
          '</div>',
      )
      wireSpeed()
      panel.querySelectorAll('[data-group]').forEach(
        (b) =>
          (b.onclick = () => {
            options[b.dataset.group] = Number(b.dataset.index)
            choices()
          }),
      )
      if ($('openMap')) $('openMap').onclick = () => enterMap(opponent ?? locationId)
      $('start').onclick = () => {
        initAudio()
        reset(options[0], options[1], ['w', 'b', Math.random() < 0.5 ? 'w' : 'b'][options[2]])
      }
    }
    choices()
  }
  $('place').onclick = () => {
    if (!mode) {
      $('new').click()
      return
    }
    openPanel(
      'Location',
      venues
        .map(
          (v, i) =>
            '<button class="venue ' +
            (i == locationId ? 'chosen' : '') +
            '">' +
            v +
            (i == locationId ? svg('tick') : '') +
            '</button>',
        )
        .join(''),
    )
    panel.querySelectorAll('button').forEach(
      (b, i) =>
        (b.onclick = () => {
          venue(i)
          environment()
          modal.close()
        }),
    )
  }
  $('view').onclick = () => {
    flat = !flat
    skyEffect(flat ? null : locationId)
    draw()
  }
  function audioControl() {
    control('sound', enabled ? 'Mute sound' : 'Enable sound', enabled ? 'sound' : 'mute')
  }
  $('sound').onclick = () => {
    enabled = !enabled
    audioControl()
    if (enabled) {
      initAudio()
      strike('c4')
      if (!intro) score.start(audio, locationId)
    } else {
      score.stop()
      audio?.suspend()
    }
  }
  $('full').hidden = !document.fullscreenEnabled
  $('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  document.onfullscreenchange = () =>
    control(
      'full',
      document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
      document.fullscreenElement ? 'exit' : 'full',
    )
  document.onkeydown = (e) => {
    if (modal.open || document.querySelector('.portraitView[open]') || e.repeat) return
    if (screening) {
      if (e.key === 'Escape' || e.key === ' ') {
        e.preventDefault()
        if (e.key === ' ' && !$('pauseFilm').hidden) $('pauseFilm').click()
        else $('endFilm').click()
      }
      return
    }
    if (flying && ['Escape', ' '].includes(e.key)) {
      e.preventDefault()
      $('skip').click()
      return
    }
    if (
      intro &&
      !$('launch').hidden &&
      ['Enter', ' '].includes(e.key) &&
      document.activeElement === document.body
    ) {
      e.preventDefault()
      $('play').click()
      return
    }
    if (intro && ['ArrowLeft', 'ArrowRight'].includes(e.key))
      $(e.key === 'ArrowLeft' ? 'previous' : 'following').click()
    if (e.key == 'Escape' && !intro) select(null)
  }
  control('full', 'Fullscreen')
  control('flip', 'Flip board')
  control('undo', 'Undo move')
  control('history', 'Move history')
  control('close', 'Close')
  audioControl()
  enterMap()
  control('pieces', 'Pieces')
  $('pieces').hidden = !board
  let roleIndex = 0
  $('pieces').onclick = () => {
    const order = 'kqnbrp'
    openPanel(
      'Pieces',
      '<div id="models"></div><div id="castnames"><span>UBIK</span><span>AIXBT</span></div><div class="showRole"><button class="round" id="prev" aria-label="Previous piece"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><div id="role"></div><p class="rotateHint">Drag to rotate</p></div><button class="round" id="next" aria-label="Next piece"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>',
    )
    function page(dir) {
      roleIndex = (roleIndex + dir + 6) % 6
      const type = order[roleIndex]
      $('role').textContent = pieceNames[type]
      display($('models'), type)
    }
    $('prev').onclick = () => page(-1)
    $('next').onclick = () => page(1)
    panel.onkeydown = (e) => {
      if ($('models') && ['ArrowLeft', 'ArrowRight'].includes(e.key))
        page(e.key == 'ArrowLeft' ? -1 : 1)
    }
    page(0)
  }
  const dust = $('dust'),
    ctx = dust.getContext('2d')
  function resize() {
    dust.width = innerWidth
    dust.height = innerHeight
    board?.resize()
  }
  resize()
  window.onresize = resize
  let stars = Array.from({ length: 110 }, () => [
    Math.random(),
    Math.random() * 0.38,
    Math.random() * 7,
    Math.random() * 0.9 + 0.35,
  ])
  let lastTime = 0
  let shine = 0
  function beacon(t, w, h) {
    if (w / h <= 1 || w / h > 2 || w <= 680) return
    let x = locationId ? 0.083 : 0.071,
      y = locationId ? 0.305 : 0.569
    const strength = 0.5 + 0.24 * Math.sin(t * 0.0016) + Math.max(0, 1 - (t - shine) / 1300)
    const glow = ctx.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * 0.106)
    glow.addColorStop(0, 'rgba(255,73,18,.27)')
    glow.addColorStop(0.4, 'rgba(255,75,18,.21)')
    glow.addColorStop(1, 'rgba(255,80,5,0)')
    ctx.globalAlpha = Math.min(1, strength)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w * 0.2, h)
    if (locationId) {
      ctx.fillStyle = '#ffae73'
      for (let i = 0; i < 45; i++) {
        let f = (i * 0.618) % 1
        ctx.globalAlpha = 0.16 * (0.5 + 0.5 * Math.sin(i + t * 0.003))
        ctx.fillRect(
          w * (i % 2 ? 0.082 : 0.694) + Math.sin(i * 42) * w * 0.04,
          h * (0.53 + f * 0.42),
          w * (0.003 + f * 0.02),
          1 + f,
        )
      }
    }
  }

  function flicker(t) {
    requestAnimationFrame(flicker)
    if (t - lastTime < 44 || document.hidden || document.body.classList.contains('world')) return
    lastTime = t
    const w = dust.width,
      h = dust.height
    ctx.clearRect(0, 0, w, h)
    beacon(t, w, h)
    ctx.fillStyle = '#fffbef'
    for (const [x, y, a, r] of stars) {
      ctx.globalAlpha = (0.4 + 0.34 * Math.sin(t * 0.0016 + a)) * (1 - y * 2)
      ctx.beginPath()
      ctx.arc(w * x, h * y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(flicker)

  realmUI = onlinePanel({
    openPanel,
    start: startOnline,
    match: () => online,
    getVenue: (i) => venues[i],
  })
  $('loading').remove()
}
boot().catch((error) => {
  console.error(error)
  document.getElementById('loading').textContent = 'Unable to prepare pieces. Reload to try again.'
})
