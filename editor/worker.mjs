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
  const { pathname, origin } = new URL(request.url)
  if (pathname !== '/write' && !pathname.startsWith('/write/'))
    return env.ASSETS.fetch(request)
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
  if (Object.hasOwn(pages, pathname)) {
    if (!['GET', 'HEAD'].includes(request.method)) return reply(405)
    const [type, body] = pages[pathname]
    return reply(200, request.method === 'HEAD' ? null : body, type)
  }
  if (pathname !== '/write/publish') return reply(404)
  if (request.method !== 'POST') return reply(405)
  if (origin !== 'https://nsym.dev' || request.headers.get('Origin') !== origin)
    return reply(403)
  if (
    request.headers.get('Content-Type')?.split(';')[0].trim() !==
    'application/json'
  )
    return reply(415)
  if (!env.BLOG_GITHUB_TOKEN) return reply(503)
  if (Number(request.headers.get('Content-Length')) > 524288) return reply(413)
  let data
  try {
    data = await request.json()
  } catch {
    return reply(400)
  }
  const { slug, title, body } = data ?? {}
  if (
    typeof slug !== 'string' ||
    slug.length > 80 ||
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ||
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 100 ||
    /[\r\n\0]/.test(title) ||
    typeof body !== 'string' ||
    !body.trim() ||
    body.length > 200000 ||
    body.includes('\0')
  )
    return reply(422)
  const date = new Date(Date.now() + 9 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
  const md = [
    '---',
    'title: ' + JSON.stringify(title.trim()),
    'createdAt: "' + date + '"',
    'updatedAt: ""',
    'published: true',
    '---',
    '',
    body,
    '',
  ].join('\n')
  const bytes = new TextEncoder().encode(md)
  if (bytes.length > 524288) return reply(413)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  try {
    const res = await send(
      'https://api.github.com/repos/nsym-m/nsym-blog/contents/articles/' +
        slug +
        '/index.md',
      {
        method: 'PUT',
        redirect: 'manual',
        headers: {
          'User-Agent': 'nsym-blog-editor',
          Authorization: 'Bearer ' + env.BLOG_GITHUB_TOKEN,
          'Content-Type': 'application/json',
          Accept: 'application/vnd.github+json',
        },
        body: JSON.stringify({
          message: 'post: ' + title.trim(),
          branch: 'main',
          content: btoa(binary),
        }),
      },
    )
    return reply(
      res.status === 201 ? 201 : [409, 422].includes(res.status) ? 409 : 502,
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
