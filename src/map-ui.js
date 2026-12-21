import { renderPortrait } from './portrait.js'
import { rivals, players, ladder, frontier, earn } from './opponents.js'
const $ = (id) => document.getElementById(id)
const base = rivals.length,
  saveKey = 'ubik.machine-open.1'
const sheetURL = (path) => 'data:image/jpeg;base64,' + $(path).textContent.trim()
const rung = (r) =>
  r.hidden ? 'After the Open' : 'Rung ' + String(r.rung).padStart(2, '0') + ' / 28'
const escape = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const thumbnailCache = new Map()
// The small map pins use the upper-right close-up.
let queue = Promise.resolve()
function portrait(img, r) {
  if (img.dataset.key === r.key) return
  img.dataset.key = r.key
  if (!r.sheet) {
    img.src = $('photo-' + r.key).src
    return
  }
  img.removeAttribute('src')
  if (!thumbnailCache.has(r.id)) {
    const next = queue.then(async () => {
      const image = new Image()
      image.src = sheetURL(r.sheet)
      await image.decode()
      const size = image.height / 2
      const region = Math.min(size, image.width * 0.215)
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 320
      c.getContext('2d').drawImage(
        image,
        image.width - region,
        (size - region) / 2,
        region,
        region,
        0,
        0,
        320,
        320,
      )
      image.removeAttribute('src')
      return c.toDataURL('image/jpeg', 0.92)
    })
    thumbnailCache.set(r.id, next)
    queue = next.catch(() => {})
  }
  thumbnailCache
    .get(r.id)
    .then((src) => {
      if (img.dataset.key === r.key) img.src = src
    })
    .catch(() => {
      thumbnailCache.delete(r.id)
      if (img.dataset.key === r.key) img.alt = r.name
    })
}
function paintFront(canvas, r, path = r.sheet) {
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', r.name + ' facing forward')
  renderPortrait(canvas, path, sheetURL(path)).catch(() => {
    if (canvas.dataset.pose === path) canvas.replaceWith('Portrait unavailable')
  })
}
function showPortrait(r) {
  const viewer = document.createElement('dialog')
  viewer.className = 'portraitView'
  viewer.setAttribute('aria-label', r.name + ' portrait')
  viewer.innerHTML =
    '<div class="portraitTools"><h2>' +
    escape(r.name) +
    '</h2><button class="dismiss round" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div><div class="portraitFrame"><canvas></canvas></div><div class="portraitActions"><button class="alternate">Alternate look</button><button class="enlarge">Zoom</button></div>'
  document.body.append(viewer)
  const canvas = viewer.querySelector('canvas')
  paintFront(canvas, r)
  const alt = viewer.querySelector('.alternate')
  alt.hidden = !r.alternate_sheets.length
  let other = false
  alt.onclick = () => {
    other = !other
    paintFront(canvas, r, other ? r.alternate_sheets[0] : r.sheet)
    alt.textContent = other ? 'Original look' : 'Alternate look'
  }
  const zoom = viewer.querySelector('.enlarge')
  canvas.onclick = zoom.onclick = () => {
    zoom.textContent = viewer.classList.toggle('zoomed') ? 'Fit' : 'Zoom'
  }
  viewer.querySelector('.dismiss').onclick = () => viewer.close()
  viewer.onclose = () => viewer.remove()
  viewer.onclick = (e) => {
    if (e.target !== viewer) return
    const box = viewer.getBoundingClientRect()
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      viewer.close()
  }
  viewer.showModal()
}
export function createMapUI({ board, venue, openPanel, start }) {
  let current = base,
    campaign = true,
    wins = new Set()
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || '[]')
    if (Array.isArray(saved))
      for (let i = 0; i < ladder.length && saved.includes(ladder[i].id); i++) earn(wins, i)
  } catch {}
  const limit = () => ladder.length - (frontier(wins) < 28 ? 1 : 0)
  const next = () => base + Math.min(frontier(wins), ladder.length - 1)
  function matchCard(i, ready) {
    const r = players[i],
      practice = i > next()
    const copy =
      '<div class="fileNo">Machine Chess Open · ' +
      rung(r) +
      '</div><div class="opponentIntro"><button class="openArt" aria-label="View portrait"><canvas></canvas><svg viewBox="0 0 24 24"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></svg></button><div><strong>' +
      escape(r.role) +
      '</strong><p>' +
      escape(r.play) +
      '</p><span class="playStyle">' +
      escape(r.plan.label) +
      '</span></div></div>' +
      (r.line ? '<blockquote>“' + escape(r.line) + '”</blockquote>' : '') +
      '<p class="assignment">' +
      r.venue +
      ' · You play ' +
      (r.side === 'w' ? 'AIXBT' : 'UBIK') +
      '</p>'
    openPanel(
      r.name,
      copy +
        (ready
          ? (practice
              ? '<p class="exhibition">Practice only. Beat ' +
                escape(players[i - 1].name) +
                ' to unlock this rung.</p>'
              : '') +
            '<button id="beginOpen" class="primary">' +
            (practice ? 'Practice match' : 'Begin match') +
            '</button>'
          : '') +
        '<a class="source" target="_blank" rel="noopener noreferrer" href="' +
        escape(r.archive) +
        '">State Archive · ' +
        escape(r.years) +
        ' ↗</a>',
    )
    const art = document.querySelector('.openArt')
    paintFront(art.querySelector('canvas'), r)
    art.onclick = () => showPortrait(r)
    if (ready) $('beginOpen').onclick = () => start(i, !practice)
  }
  function dossier(i) {
    if (i >= base) return matchCard(i, false)
    const r = players[i]
    openPanel(
      r.name,
      '<div class="archivePhoto"><img alt=""></div><div class="fileNo">' +
        r.file +
        ' · ' +
        r.years +
        '</div><p>' +
        r.bio +
        '</p><p class="assignment">Chess arena · ' +
        r.venue +
        '<br>Commands ' +
        (r.side === 'w' ? 'UBIK' : 'AIXBT') +
        ' · ' +
        r.style +
        '</p><a class="source" href="' +
        r.source +
        '" target="_blank" rel="noopener noreferrer">State Archive · Character file ↗</a>',
    )

    portrait(document.querySelector('.archivePhoto img'), r)
  }
  $('bust').innerHTML =
    '<img alt=""><span></span><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/></svg>'
  $('bust').onclick = () => (campaign ? showPortrait(players[current]) : dossier(current))
  const pins = rivals.map((_, arena) => {
    const b = document.createElement('button')
    b.dataset.index = arena
    b.innerHTML = '<div><img alt=""></div><span></span><i></i>'
    $('pins').append(b)
    return b
  })
  function choose(idx = next()) {
    campaign = idx >= base
    current = campaign ? Math.min(idx, base + limit() - 1) : idx
    const r = players[current],
      practice = campaign && current > next()
    venue(r.arena)
    document.body.classList.toggle('openMode', campaign)
    $('practice').setAttribute('aria-pressed', !campaign)
    $('quest').setAttribute('aria-pressed', campaign)
    $('quest').textContent = campaign ? 'Campaign · ' + Math.min(28, wins.size) + '/28' : 'Campaign'
    $('subtitle').innerHTML = campaign
      ? 'Machine Chess Open <i></i> Ubikistan'
      : 'Ubikistan <i></i> Choose your opponent'
    $('roster').textContent = campaign ? 'The ladder' : 'All opponents'
    $('rival').textContent = r.name
    $('homePlace').textContent = r.venue
    $('tier').textContent = campaign
      ? rung(r) + (wins.has(r.id) ? '  ✓' : practice ? '  ·  Locked' : '')
      : 'Level ' + String(r.rank).padStart(2, '0') + '  ·  ' + (r.side === 'w' ? 'White' : 'Purple')
    $('style').textContent = campaign
      ? r.role
      : r.style + '  ·  You play ' + (r.side === 'b' ? 'UBIK' : 'AIXBT')
    $('challenge').textContent = practice ? 'Practice' : 'Play'
    $('bust').querySelector('span').textContent = campaign ? 'Portrait' : r.file
    $('bust').title = r.name + (campaign ? ' · Portrait' : ' · State Archive')
    $('bust').setAttribute('aria-label', campaign ? 'View portrait' : 'Open character file')
    portrait($('bust').querySelector('img'), r)
    $('rival').classList.toggle('longName', r.name.length > 10)
    $('scout').className = 'side' + r.side
    pins.forEach((b, arena) => {
      // A second click at a shared stop cycles between its two tournament dates.
      const dates = campaign
        ? ladder.slice(0, limit()).flatMap((op, n) => (op.arena === arena ? [base + n] : []))
        : [arena]
      const shown = dates.includes(current)
        ? current
        : (dates.find((j) => j >= next()) ?? dates.at(-1))
      const p = players[shown]
      b.className = 'pin side' + p.side
      b.classList.toggle('locked', campaign && shown > next())
      b.setAttribute('aria-pressed', shown === current)
      b.setAttribute('aria-label', p.name + ' at ' + p.venue)
      b.querySelector('span').textContent = p.name
      b.lastChild.textContent = campaign ? (wins.has(p.id) ? '✓' : p.rung || '★') : ''
      portrait(b.querySelector('img'), p)
      b.onclick = () =>
        choose(shown === current ? dates[(dates.indexOf(shown) + 1) % dates.length] : shown)
    })
  }
  $('roster').onclick = () => {
    const list = campaign ? ladder.slice(0, limit()) : rivals
    const offset = campaign ? base : 0
    openPanel(
      campaign ? 'Machine Chess Open' : 'Opponents',
      (campaign
        ? '<p class="exhibition">Win each rung to unlock the next. Practice matches leave your progress unchanged.</p>'
        : '') +
        '<div class="directory">' +
        list
          .map((r, n) => {
            const i = n + offset
            return (
              '<button class="venue ' +
              (i === current ? 'chosen' : '') +
              '"><small>' +
              (r.hidden ? '★' : String(n + 1).padStart(2, '0')) +
              '</small><img alt=""><div>' +
              escape(r.name) +
              '<small>' +
              escape(r.venue) +
              '</small></div>' +
              (campaign ? (wins.has(r.id) ? '✓' : i === next() ? 'Play' : 'Practice') : '') +
              '</button>'
            )
          })
          .join('') +
        '</div>',
    )
    document.querySelectorAll('.directory button').forEach((el, n) => {
      portrait(el.querySelector('img'), list[n])
      el.onclick = () => {
        $('modal').close()
        board?.recenter()
        choose(n + offset)
      }
    })
    document.querySelector('.directory .chosen')?.scrollIntoView({ block: 'nearest' })
  }
  $('quest').onclick = () => {
    board?.recenter()
    choose(next())
  }
  $('practice').onclick = () => {
    board?.recenter()
    choose(players[current].arena)
  }
  function step(dir) {
    const start = campaign ? base : 0,
      size = campaign ? limit() : base
    board?.recenter()
    choose(start + ((current - start + dir + size) % size))
  }
  $('previous').onclick = () => step(-1)
  $('following').onclick = () => step(1)
  $('play').onclick = () => (campaign ? matchCard(current, true) : start(current, false))
  function record(i) {
    const count = earn(wins, i - base)
    try {
      localStorage.setItem(saveKey, JSON.stringify([...wins]))
    } catch {}
    return count === ladder.length
      ? 'Machine Chess Open complete'
      : count === 28
        ? 'A hidden challenger has arrived.'
        : ladder[count].name + ' unlocked · ' + count + '/28'
  }
  return { choose, record, dossier, portrait, next }
}
