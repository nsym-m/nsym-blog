import { admin } from '../workers/admin.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPair, SignJWT } from 'jose'
import { handle } from './worker.mjs'
const { privateKey, publicKey } = await generateKeyPair('RS256')
const config = {
  issuer: 'https://example.cloudflareaccess.com',
  aud: 'editor',
  email: 'author@example.com',
}
const env = {
  EDITOR_ACCESS: JSON.stringify(config),
  BLOG_GITHUB_TOKEN: 'fake',
  ASSETS: { fetch: () => new Response('public') },
}
const jwt = (overrides = {}) =>
  new SignJWT({
    iss: config.issuer,
    aud: config.aud,
    email: config.email,
    sub: 'author',
    exp: Math.floor(Date.now() / 1000) + 600,
    ...overrides,
  })
    .setIssuedAt()
    .setProtectedHeader({ alg: 'RS256' })
    .sign(privateKey)
const valid = await jwt()
const article = {
  title: '日本語の記事',
  body: '## 見出し\n\n本文',
  slug: 'test-article',
}
const request = (path, token, body, origin = 'https://nsym.dev') =>
  new Request('https://nsym.dev' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      ...(token ? { 'Cf-Access-Jwt-Assertion': token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
const check = (req, send, settings = env) =>
  handle(
    req,
    settings,
    () => publicKey,
    send ||
      (() => {
        throw Error('unexpected')
      }),
  )
test('public pages remain accessible, private resources require login', async () => {
  assert.equal(await (await check(request('/'))).text(), 'public')
  for (const p of [
    '/write',
    '/write/app.js',
    '/write/highlight.js',
    '/write/style.css',
    '/write/publish',
  ])
    assert.equal((await check(request(p))).status, 401)
  const res = await check(request('/write', valid))
  assert.equal(res.status, 200)
  assert.doesNotMatch(await res.text(), /github_pat|type="password"/)
  assert.match(res.headers.get('Cache-Control'), /no-store/)
})
test('invalid signature, expiry, issuer, audience, email and missing settings fail closed', async () => {
  for (const token of [
    valid + 'bad',
    await jwt({ exp: 1 }),
    await jwt({ iss: 'https://other.cloudflareaccess.com' }),
    await jwt({ aud: 'other' }),
    await jwt({ email: 'other@example.com' }),
  ]) {
    assert.ok(
      [401, 403].includes(
        (await check(request('/write/publish', token, article))).status,
      ),
    )
  }
  assert.equal((await check(request('/write', valid), null, {})).status, 401)
})
test('reject cross-origin submission and unsafe paths', async () => {
  assert.equal(
    (
      await check(
        request('/write/publish', valid, article, 'https://elsewhere.example'),
      )
    ).status,
    403,
  )
  for (const slug of ['../x', 'x/y', '', 'a'.repeat(81)])
    assert.equal(
      (await check(request('/write/publish', valid, { ...article, slug })))
        .status,
      422,
    )
})
test('create only in the intended repo, preserve Unicode, never overwrite', async () => {
  let sent
  const res = await check(
    request('/write/publish', valid, {
      ...article,
      branch: 'other',
      sha: 'bad',
    }),
    async (url, opts) => {
      sent = { url, opts }
      return Response.json(
        { content: { sha: 'a'.repeat(40) } },
        { status: 201 },
      )
    },
  )
  assert.equal(res.status, 201)
  assert.equal(
    sent.url,
    'https://api.github.com/repos/nsym-m/nsym-blog/contents/articles/test-article/index.md',
  )
  // Workers rejects redirect: error at the configured compatibility date.
  assert.equal(sent.opts.redirect, 'manual')
  assert.equal(sent.opts.headers.Authorization, 'Bearer fake')
  const data = JSON.parse(sent.opts.body)
  assert.equal(data.branch, 'main')
  assert.equal(data.sha, undefined)
  assert.match(
    Buffer.from(data.content, 'base64').toString(),
    /published: true\n---\n\n## 見出し\n\n本文/,
  )
  assert.equal(
    (
      await check(
        request('/write/publish', valid, article),
        async () => new Response(null, { status: 422 }),
      )
    ).status,
    409,
  )
})

test('manage requires authentication; drafts, editing and deletion use version checks', async () => {
  const path = '/write/manage'
  let file = null,
    version = 0
  const git = async (url, opts) => {
    if (url.includes('git/trees/'))
      return Response.json({
        tree: file
          ? [
              {
                path: 'articles/test-article/index.md',
                type: 'blob',
                sha: file.sha,
              },
            ]
          : [],
      })
    assert(url.includes('/contents/articles/test-article/index.md'))
    if (opts.method === 'GET') return Response.json(file)
    const data = JSON.parse(opts.body)
    if (file && file.sha !== data.sha) return Response.json({}, { status: 409 })
    if (opts.method === 'DELETE') {
      file = null
      return Response.json({})
    }
    file = { sha: String(++version).padStart(40, '0'), content: data.content }
    return Response.json(
      { content: file },
      { status: version === 1 ? 201 : 200 },
    )
  }
  const call = (action, fields = {}) =>
    check(request(path, valid, { ...article, action, ...fields }), git)
  assert.equal(
    (await check(request(path, null, { action: 'list' }))).status,
    401,
  )
  assert.equal((await call('create', { published: false })).status, 201)
  assert.equal((await (await call('list')).json())[0].published, false)
  const draft = await (await call('read')).json()
  assert.equal(draft.body, article.body)
  assert.equal(
    (await call('update', { sha: draft.sha, published: true, title: '変更後' }))
      .status,
    200,
  )
  const live = await (await call('read')).json()
  assert.equal(live.createdAt, draft.createdAt)
  assert.equal(live.title, '変更後')
  assert.equal(live.published, true)
  assert.equal(
    (await call('update', { sha: draft.sha, published: false })).status,
    409,
  )
  assert.equal((await call('delete', { sha: live.sha })).status, 422)
  assert.equal(
    (await call('delete', { sha: draft.sha, confirm: article.slug })).status,
    409,
  )
  assert.equal(
    (await call('delete', { sha: live.sha, confirm: article.slug })).status,
    200,
  )
  assert.deepEqual(await (await call('list')).json(), [])
})

test('admin validates its configured audience and origin and never serves public assets', async () => {
  const host = 'https://admin.nsym.dev'
  const adminEnv = {
    ...env,
    EDITOR_ACCESS: JSON.stringify({ ...config, aud: 'admin' }),
  }
  const token = await jwt({ aud: 'admin' })
  const checkAdmin = (path, auth, origin, body) =>
    admin(
      new Request(host + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          Origin: origin || host,
          ...(auth ? { 'Cf-Access-Jwt-Assertion': auth } : {}),
        },
        body: body && JSON.stringify(body),
      }),
      adminEnv,
      () => publicKey,
      async () =>
        Response.json({ content: { sha: 'a'.repeat(40) } }, { status: 201 }),
    )
  for (const path of [
    '/',
    '/write/app.js',
    '/write/highlight.js',
    '/write/style.css',
    '/write/manage',
  ]) {
    assert.equal((await checkAdmin(path)).status, 401)
  }
  assert.equal((await checkAdmin('/', valid)).status, 401)
  const res = await checkAdmin('/', token)
  assert.equal(res.status, 200)
  assert.match(await res.text(), /href="https:\/\/nsym.dev\/"/)
  assert.equal((await checkAdmin('/articles/anything', token)).status, 404)
  const create = { ...article, action: 'create', published: false }
  assert.equal(
    (await checkAdmin('/write/manage', token, 'https://nsym.dev', create))
      .status,
    403,
  )
  assert.equal(
    (await checkAdmin('/write/manage', token, host, create)).status,
    201,
  )
  const live = { ...env, ADMIN_LIVE: '1' }
  assert.equal(
    (await check(request('/write'), null, live)).headers.get('location'),
    host + '/',
  )
  assert.equal(
    (await check(request('/write/manage', valid, create), null, live)).status,
    410,
  )
})

test('shared Access login serves the editor only on admin after cutover', async () => {
  const live = { ...env, ADMIN_LIVE: '1' }
  const host = 'https://admin.nsym.dev'
  for (const path of [
    '/',
    '/write/app.js',
    '/write/highlight.js',
    '/write/style.css',
  ]) {
    const req = new Request(host + path, {
      headers: { 'Cf-Access-Jwt-Assertion': valid },
    })
    const res = await admin(req, env, () => publicKey)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('Cache-Control'), /no-store/)
  }
  assert.equal(
    (await admin(request('/write', valid), env, () => publicKey)).status,
    403,
  )
  for (const path of ['/write', '/write/']) {
    const res = await check(request(path, valid), null, live)
    assert.equal(res.status, 302)
    assert.equal(res.headers.get('Location'), host + '/')
  }
  for (const path of ['/write/app.js', '/write/manage', '/write/publish'])
    assert.equal((await check(request(path, valid), null, live)).status, 410)
})

test('redirect legacy article and index links without losing query parameters', async () => {
  for (const [path, target] of [
    ['/blog', '/blogs'],
    ['/blog?source=Zenn', '/blogs?source=Zenn'],
    ['/articles/', '/blogs'],
    ['/articles', '/blogs'],
    [
      '/articles/test-article/?utm_source=abc',
      '/blogs/test-article?utm_source=abc',
    ],
    ['/blog/test-article', '/blogs/test-article'],
  ]) {
    const res = await check(request(path))
    assert.equal(res.status, 308)
    assert.equal(res.headers.get('location'), 'https://nsym.dev' + target)
  }
  for (const path of [
    '/blogs',
    '/blogs/test-article',
    '/blogroll',
    '/articleship',
    '/og/test-article',
  ]) {
    assert.equal((await check(request(path))).status, 200)
  }
})

test('only an authenticated same-origin preview can fetch metadata, without author credentials', async () => {
  const origin = 'https://admin.nsym.dev'
  const url = 'https://example.com/blog'
  let calls = 0
  const invoke = (token, from = origin) =>
    admin(
      new Request(origin + '/write/link-preview', {
        method: 'POST',
        headers: {
          Origin: from,
          'Content-Type': 'application/json',
          'Cf-Access-Jwt-Assertion': token,
        },
        body: JSON.stringify({ url }),
      }),
      env,
      () => publicKey,
      async (target, opts) => {
        calls++
        assert.equal(target, url)
        assert.equal(opts.redirect, 'manual')
        assert.equal(opts.credentials, 'omit')
        assert.deepEqual(Object.keys(opts.headers).sort(), [
          'Accept',
          'User-Agent',
        ])
        return new Response(
          '<title>記事</title><meta property="og:image" content="/card.png">',
          { headers: { 'Content-Type': 'text/html' } },
        )
      },
    )
  assert.equal((await invoke('')).status, 401)
  assert.equal((await invoke(valid, 'https://nsym.dev')).status, 403)
  assert.equal(calls, 0)
  assert.deepEqual(await (await invoke(valid)).json(), {
    title: '記事',
    image: 'https://example.com/card.png',
  })
  assert.equal(calls, 1)
})
