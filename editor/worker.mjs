import { lookupMetadata } from '../src/lib/link-metadata.mjs'
import { previewURL } from '../src/lib/link-cards.mjs'
import { manage } from './manage.mjs'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import pages from './generated.mjs'
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
}
const reply = (status, body = '', type = 'text/plain') =>
  new Response(body, {
    status,
    headers: { ...headers, 'Content-Type': type + '; charset=utf-8' },
  })
const keys = new Map()
function getKeys(issuer) {
  if (!keys.has(issuer))
    keys.set(
      issuer,
      createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs')),
    )
  return keys.get(issuer)
}
export async function handle(
  request,
  env,
  resolveKeys = getKeys,
  send = fetch,
) {
  const url = new URL(request.url)
  const { pathname } = url
  if (/^\/(articles|blog)(?:\/|$)/.test(pathname)) {
    url.pathname = pathname
      .replace(/^\/(articles|blog)/, '/blogs')
      .replace(/\/+$/, '')
    return Response.redirect(url.href, 308)
  }
  if (pathname !== '/write' && !pathname.startsWith('/write/'))
    return env.ASSETS.fetch(request)
  if (env.ADMIN_LIVE === '1') {
    if (
      (pathname === '/write' || pathname === '/write/') &&
      ['GET', 'HEAD'].includes(request.method)
    )
      return Response.redirect('https://admin.nsym.dev/', 302)
    return reply(410)
  }
  return handleEditor(request, env, 'https://nsym.dev', resolveKeys, send)
}

export async function handleEditor(
  request,
  env,
  expectedOrigin,
  resolveKeys = getKeys,
  send = fetch,
) {
  const { origin, pathname } = new URL(request.url)
  if (origin !== expectedOrigin) return reply(403)
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) return reply(401, 'Cloudflare Access へのログインが必要です。')
  try {
    const { issuer, aud, email } = JSON.parse(env.EDITOR_ACCESS)
    if (
      !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      !aud ||
      !email
    )
      throw Error()
    const { payload } = await jwtVerify(token, resolveKeys(issuer), {
      issuer,
      audience: aud,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'email', 'sub'],
    })
    if (payload.email.toLowerCase() !== email.toLowerCase()) return reply(403)
  } catch {
    return reply(401)
  }
  if (pathname === '/write/') return Response.redirect(origin + '/write', 302)
  const page = pathname === '/' ? '/write' : pathname
  if (Object.hasOwn(pages, page)) {
    if (!['GET', 'HEAD'].includes(request.method)) return reply(405)
    const [type, body] = pages[page]
    return reply(200, request.method === 'HEAD' ? null : body, type)
  }
  const preview = pathname === '/write/link-preview'
  if (!preview && !['/write/publish', '/write/manage'].includes(pathname))
    return reply(404)
  if (request.method !== 'POST') return reply(405)
  if (request.headers.get('Origin') !== origin) return reply(403)
  if (
    request.headers.get('Content-Type')?.split(';')[0].trim() !==
    'application/json'
  )
    return reply(415)
  if (!preview && !env.BLOG_GITHUB_TOKEN) return reply(503)
  if (Number(request.headers.get('Content-Length')) > 524288) return reply(413)
  let data
  try {
    data = await request.json()
  } catch {
    return reply(400)
  }
  if (preview) {
    if (!previewURL(data?.url)) return reply(400)
    const metadata = await lookupMetadata(data.url, send)
    return reply(200, JSON.stringify(metadata), 'application/json')
  }
  try {
    const result = await manage(
      pathname === '/write/publish'
        ? { ...data, action: 'create', published: true }
        : data,
      env.BLOG_GITHUB_TOKEN,
      send,
    )
    return reply(
      result.status,
      JSON.stringify(result.data || {}),
      'application/json',
    )
  } catch {
    return reply(502)
  }
}
export default {
  fetch(request, env) {
    return handle(request, env)
  },
}
