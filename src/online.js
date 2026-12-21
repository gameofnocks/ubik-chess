const $ = (id) => document.getElementById(id)
const inviteKey = 'ubik.invite'
const nameOf = (s) => (s === 'w' ? 'UBIK' : 'AIXBT')
const escape = (s) => String(s).replace(/[&<>"']/g, (x) => '&#' + x.charCodeAt(0) + ';')
export async function api(path, body) {
  const res = await fetch(
    './api/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(9000),
        }
      : { cache: 'no-store', signal: AbortSignal.timeout(9000) },
  )
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('The online server is unavailable.')
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Unable to connect')
  return result
}
export function onlinePanel({ openPanel, start, match, getVenue }) {
  let demoMode = false,
    pending = false,
    loading = 0
  const action = (id, fn) => {
    if (!$(id)) return
    $(id).onclick = async () => {
      if (pending) return
      pending = true
      try {
        await fn()
      } catch (err) {
        if ($('networkError')) $('networkError').textContent = err.message
      } finally {
        pending = false
      }
    }
  }
  const button = (id, label, primary = false) =>
    '<button class="' + (primary ? 'primary' : 'venue') + '" id="' + id + '">' + label + '</button>'
  function panel(html) {
    openPanel(
      'Realm',
      '<section id="onlinePanel">' + html + '<div role="alert" id="networkError"></div></section>',
    )
  }
  const query = new URLSearchParams(location.search)
  let failed = query.has('login')
  async function open() {
    if (location.protocol === 'file:') {
      panel(
        '<p>Online games need the UBIK CHESS server. Open the hosted game to sign in or continue playing offline.</p>',
      )
      return
    }
    const version = ++loading
    panel('<p>Connecting…</p>')
    let data
    try {
      data = await api('lobby')
    } catch {
      if ($('onlinePanel') && version === loading)
        panel(
          '<p>Could not reach the realm server. Local games are still available.</p>' +
            button('retry', 'Retry'),
        )
      action('retry', open)
      return
    }
    if (!$('onlinePanel') || version !== loading || !$('modal').open) return
    const { me, leaders, dev, providers, active } = data
    demoMode = dev
    const invite = sessionStorage.getItem(inviteKey)
    let html = dev ? '<div class="tagline">Local demo · Test points only</div>' : ''
    if (!me) {
      html +=
        '<p>' +
        (invite
          ? 'Sign in to accept your invitation.'
          : 'Challenge a friend or earn points against the realm’s champions.') +
        '</p>'
      if (failed) {
        html += '<p>Sign-in was cancelled or failed. Try again.</p>'
        failed = false
      }
      for (const id of ['x', 'telegram']) {
        html +=
          '<button class="venue" id="signin-' +
          id +
          '" ' +
          (providers.includes(id) ? '' : 'disabled') +
          '>Continue with ' +
          (id === 'x' ? 'X' : 'Telegram') +
          (providers.includes(id) ? ' ↗' : ' · Setup needed') +
          '</button>'
      }
      if (dev) html += button('testAccount', 'Try a demo account', true)
      html +=
        '<p class="fine">Each sign-in provider has its own profile. Only your game alias is shown to other players.</p>'
    } else {
      html +=
        '<div class="profile"><strong>' +
        escape(me.alias) +
        '</strong><b>' +
        (me.pvp + me.cpu) +
        ' pts</b></div><div class="fine">Players ' +
        me.pvp +
        ' &nbsp; · &nbsp; AI ' +
        me.cpu +
        '</div>'
      if (active) {
        if (match()?.id === active) {
          html += button('back', match().waiting ? 'Show invitation' : 'Return to match', true)
        } else html += button('resume', 'Resume match', true)
        html += button('resign', 'End match…')
      } else {
        if (invite)
          html +=
            button('join', 'Accept invitation', true) + button('dismiss', 'Dismiss invitation')
        html += '<h3>Play a friend · 25 pts</h3>' + button('invite', 'Create invitation')
        html +=
          '<h3>Challenge the computer</h3><div class="row">' +
          ['Easy · 5', 'Medium · 10', 'Hard · 20']
            .map(
              (l, i) =>
                '<button class="choice ' +
                (i === 1 ? 'chosen' : '') +
                '" data-skill="' +
                i +
                '">' +
                l +
                '</button>',
            )
            .join('') +
          '</div>'
        html +=
          button('vsWhite', 'UBIK <small>' + getVenue(0) + '</small>') +
          button('vsBlack', 'AIXBT <small>' + getVenue(1) + '</small>')
      }
    }
    html +=
      '<h3>Leaderboard</h3>' +
      (leaders.length
        ? leaders
            .map(
              (p, i) =>
                '<div class="leader"><span>' +
                (i + 1) +
                ' &nbsp; ' +
                escape(p.alias) +
                '</span><b>' +
                (p.cpu + p.pvp) +
                ' pts</b></div>',
            )
            .join('')
        : '<p class="fine">Win a Realm match to take first place.</p>')
    if (me) html += button('logout', 'Sign out')
    panel(html)
    for (const name of providers) action('signin-' + name, () => location.assign('/auth/' + name))
    action('testAccount', async () => {
      await api('demo', {})
      await open()
    })
    action('logout', async () => {
      await api('logout', {})
      location.assign('/')
    })
    action('dismiss', () => {
      sessionStorage.removeItem(inviteKey)
      return open()
    })
    action('resume', async () => start(await api('game?id=' + active)))
    action('join', async () => {
      const r = await api('join', { id: invite })
      sessionStorage.removeItem(inviteKey)
      start(r)
    })
    action('back', () => (match().waiting ? waiting(match()) : $('modal').close()))
    action('resign', () => {
      panel(
        '<p>End this game? After four half-moves, leaving counts as a loss.</p>' +
          button('end', 'End match', true) +
          button('return', 'Back'),
      )
      action('return', open)
      action('end', async () => {
        await api('resign', { id: active })
        location.assign('/?online')
      })
    })
    let skill = 1
    const choices = document.querySelectorAll('[data-skill]')
    for (const el of choices)
      el.onclick = () => {
        skill = Number(el.dataset.skill)
        for (const c of choices) c.classList.toggle('chosen', c === el)
      }
    for (const [id, side] of [
      ['invite', 'w'],
      ['vsWhite', 'b'],
      ['vsBlack', 'w'],
    ]) {
      action(id, async () =>
        start(await api('create', { side, level: id === 'invite' ? null : skill })),
      )
    }
  }
  function waiting(state) {
    panel(
      (demoMode
        ? '<p>Open this link in a private window on this computer. You play '
        : '<p>Send this private link to a friend. You play ') +
        nameOf(state.side) +
        '.</p><input readonly aria-label="Invitation link" id="inviteUrl">' +
        button('copy', 'Copy invitation', true) +
        '<p class="fine">Waiting for your opponent…</p>' +
        button('manage', 'Manage match'),
    )
    $('inviteUrl').value = location.origin + '/#join=' + state.id
    $('inviteUrl').onclick = () => $('inviteUrl').select()
    action('copy', async () => {
      $('inviteUrl').select()
      await navigator.clipboard.writeText($('inviteUrl').value)
      $('copy').textContent = 'Copied'
    })
    action('manage', open)
  }
  $('realm').onclick = open
  // Multiplayer is switched off while the Realm button is hidden.
  if (location.protocol !== 'file:' && !$('realm').hidden) {
    const invite = location.hash.match(/^#join=([A-Za-z0-9_-]{43})$/)?.[1]
    if (invite) sessionStorage.setItem(inviteKey, invite)
    if (invite || query.has('online') || failed) {
      history.replaceState(null, '', location.pathname)
      open()
    }
  }
  return { open, waiting }
}
