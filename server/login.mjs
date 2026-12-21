import { randomBytes, createHash } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify } from 'jose'
export const token = () => randomBytes(32).toString('base64url')
export const hash = (s) => createHash('sha256').update(s).digest('base64url')
const tg = 'https://oauth.telegram.org'
const keys = createRemoteJWKSet(new URL(tg + '/.well-known/jwks.json'))
const providers = {
  telegram: { url: tg + '/auth', token: tg + '/token', scope: 'openid' },
  x: {
    url: 'https://x.com/i/oauth2/authorize',
    token: 'https://api.x.com/2/oauth2/token',
    scope: 'tweet.read users.read',
  },
}
export function loginConfig(site, env) {
  const config = {}
  for (const [name, provider] of Object.entries(providers)) {
    const id = env[name.toUpperCase() + '_CLIENT_ID'],
      secret = env[name.toUpperCase() + '_CLIENT_SECRET']
    if (id && secret)
      config[name] = { ...provider, id, secret, redirect: site + '/auth/' + name + '/callback' }
  }
  return config
}
export function authorize(p, state, verifier) {
  return (
    p.url +
    '?' +
    new URLSearchParams({
      client_id: p.id,
      redirect_uri: p.redirect,
      response_type: 'code',
      scope: p.scope,
      state,
      code_challenge: hash(verifier),
      code_challenge_method: 'S256',
    })
  )
}
export async function identity(provider, p, code) {
  const res = await fetch(p.token, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: { Authorization: 'Basic ' + Buffer.from(p.id + ':' + p.secret).toString('base64') },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: code.value,
      redirect_uri: p.redirect,
      code_verifier: code.verifier,
      client_id: p.id,
    }),
  })
  if (!res.ok) throw Error('Token exchange failed')
  const data = await res.json()
  if (provider === 'telegram') {
    const { payload } = await jwtVerify(data.id_token, keys, {
      issuer: tg,
      audience: p.id,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'iat', 'exp'],
      maxTokenAge: '10m',
    })
    if (!payload.sub) throw Error('Missing identity')
    return 'telegram:' + payload.sub
  }
  if (!data.access_token) throw Error('No token')
  const user = await fetch('https://api.x.com/2/users/me', {
    redirect: 'error',
    signal: AbortSignal.timeout(9000),
    headers: { Authorization: 'Bearer ' + data.access_token },
  })
  const id = user.ok && (await user.json()).data?.id
  if (!id || typeof id !== 'string') throw Error('Missing identity')
  return 'x:' + id
}
