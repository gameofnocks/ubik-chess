import { rounds, YOU, pairing, clockText } from './knockout.js'
import { players } from './opponents.js'

const $ = (id) => document.getElementById(id)
const name = (id) => (id === YOU ? 'You' : players[id].name)
function entrant(id, winner) {
  if (id === undefined) return '<div class="seed pending"><i></i>To be decided</div>'
  const avatar = id === YOU ? '<i>★</i>' : '<img alt="" data-seed="' + id + '">'
  return (
    '<div class="seed ' +
    (winner === id ? 'winner' : winner !== undefined ? 'loser' : '') +
    '">' +
    avatar +
    '<span>' +
    name(id) +
    '</span>' +
    (winner === id ? '<b>✓</b>' : '') +
    '</div>'
  )
}

function bracket(cup) {
  return rounds
    .map((title, r) => {
      let matches = ''
      const field = cup.stages[r]
      for (let j = 0; j < 2 ** (rounds.length - 1 - r); j++) {
        const a = field?.[j * 2],
          b = field?.[j * 2 + 1],
          winner = cup.stages[r + 1]?.[j]
        matches +=
          '<div class="cupPair ' +
          (a === YOU && winner === undefined ? 'current' : '') +
          '"><div>' +
          entrant(a, winner) +
          entrant(b, winner) +
          '</div></div>'
      }
      return (
        '<section class="cupColumn" data-stage="' +
        r +
        '"><h3>' +
        title +
        '</h3>' +
        matches +
        '</section>'
      )
    })
    .join('')
}

export function paintClocks(clock, human, now) {
  for (const side of ['w', 'b']) {
    const ms = clock.read(side, now),
      label = side === human ? 'You' : 'AI'
    const text = clockText(ms)
    for (const node of document.querySelectorAll('[data-clock="' + side + '"]')) {
      if (node.textContent !== text) node.textContent = text
      if (node.getAttribute('aria-label') !== label + ' ' + text)
        node.setAttribute('aria-label', label + ' ' + text)
      node.parentElement.classList.toggle('running', clock.running === side)
      node.parentElement.classList.toggle('urgent', ms <= 30000)
    }
  }
}

export function clockMarkup(human, opponent) {
  return ['w', 'b']
    .map(
      (s) =>
        '<span class="clock ' +
        s +
        '"><span>' +
        (s === human ? 'You' : name(opponent)) +
        '</span><b data-clock="' +
        s +
        '">5:00</b></span>',
    )
    .join('')
}

export function showBracket(
  cup,
  { openPanel, portrait, start, shuffle, leave, resign, resume, clock },
) {
  const live = cup.phase === 'live',
    finished = cup.phase === 'champion' || cup.phase === 'out'
  const { human, opponent } = pairing(cup)
  const rival = players[opponent]
  const first = cup.round === 0 && !cup.rematch && !finished && !live
  const heading = finished
    ? cup.phase === 'champion'
      ? 'You are champion'
      : 'Knocked out'
    : 'Knockout'
  const detail = finished
    ? cup.reason +
      ' · ' +
      (cup.phase === 'champion'
        ? 'Knockout winner'
        : name(cup.stages.at(-1)[0]) + ' wins the tournament')
    : rounds[cup.round] + (cup.rematch ? ' · Rematch ' + cup.rematch : '') + ' · ' + rival.venue
  const headline = finished
    ? cup.phase === 'champion'
      ? 'Four wins · Title secured'
      : 'Eliminated in the ' + rounds[cup.round].toLowerCase()
    : 'You vs ' + rival.name + ' · You play ' + (human === 'w' ? 'UBIK' : 'AIXBT')
  const note = finished
    ? 'The tournament is complete.'
    : live
      ? 'Clocks run while the bracket is open.'
      : (cup.reason
          ? cup.reason + (cup.rematch ? ' · Draw. Colors reversed. ' : ' · You advance. ')
          : '') + '5 min each · No increment or undo. Draws are replayed.'
  const primary = live
    ? 'Resume game'
    : finished
      ? 'New knockout'
      : cup.rematch
        ? 'Play rematch'
        : first
          ? 'Start tournament'
          : 'Play ' + rounds[cup.round].toLowerCase()
  openPanel(
    heading,
    '<div id="cup"><div class="cupMeta">16 players · 5 + 0 · Single elimination</div>' +
      '<div class="cupSummary"><div><strong>' +
      headline +
      '</strong><div>' +
      detail +
      '</div></div>' +
      (live ? '<div class="clocks">' + clockMarkup(human, opponent) + '</div>' : '') +
      '</div>' +
      '<div class="cupTabs">' +
      rounds.map((title, i) => '<button data-round="' + i + '">' + title + '</button>').join('') +
      '</div>' +
      '<div class="bracket">' +
      bracket(cup) +
      '</div>' +
      '<div class="cupActions"><div><p>' +
      note +
      '</p><small>Other pairings are simulated using opponent levels.</small></div>' +
      '<div class="row"><button id="cupSecondary">' +
      (live ? 'Resign' : first ? 'Redraw' : 'Return to map') +
      '</button>' +
      '<button class="primary" id="cupPrimary">' +
      primary +
      '</button></div></div></div>',
  )
  $('modal').scrollTop = 0
  document
    .querySelectorAll('[data-seed]')
    .forEach((img) => portrait(img, players[img.dataset.seed]))
  function stage(i) {
    for (const el of document.querySelectorAll('[data-round]'))
      el.setAttribute('aria-pressed', Number(el.dataset.round) === i)
    for (const el of document.querySelectorAll('[data-stage]'))
      el.classList.toggle('displayStage', Number(el.dataset.stage) === i)
  }
  for (const el of document.querySelectorAll('[data-round]'))
    el.onclick = () => stage(Number(el.dataset.round))
  stage(finished ? 3 : cup.round)
  if (live) paintClocks(clock, human, performance.now())
  $('cupPrimary').onclick = live ? resume : finished ? shuffle : start
  $('cupSecondary').onclick = live ? resign : first ? shuffle : leave
}
