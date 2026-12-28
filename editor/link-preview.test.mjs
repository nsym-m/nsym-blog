import { test } from 'node:test'
import assert from 'node:assert/strict'
import stringify from 'rehype-stringify'
import sanitize from 'rehype-sanitize'
import { markdownToHast } from '../src/lib/markdown.mjs'
import { markPreviewLinks, renderLinkCards } from '../src/lib/link-cards.mjs'
import { parseMetadata, lookupMetadata } from '../src/lib/link-metadata.mjs'

const url = 'https://example.com/articles/one'
const meta = { title: '記事のタイトル', image: 'https://example.com/og.png' }
const render = async (source, lookup) =>
  String(
    await markdownToHast()
      .use(renderLinkCards, lookup)
      .use(stringify)
      .process(source),
  )
const preview = markdownToHast()
  .use(sanitize)
  .use(markPreviewLinks)
  .use(stringify)

test('standalone URL, autolink and labeled link get cards without extra requests', async () => {
  const source = [
    '前の文',
    url,
    '次の文',
    '',
    '<' + url + '>',
    '',
    '[リンク先](' + url + ')',
  ].join('\n')
  let count = 0
  const html = await render(source, async () => {
    count++
    return meta
  })
  assert.equal(count, 1)
  assert.equal(html.match(/class="link-card"/g).length, 3)
  assert.equal(
    String(preview.processSync(source)).match(/data-preview/g).length,
    3,
  )
  assert.match(html, /<strong>記事のタイトル<\/strong>/)
  assert.match(html, /<strong>リンク先<\/strong>/)
  assert.match(html, /loading="lazy"/)
  assert.match(html, /referrerpolicy="no-referrer"/)
  assert.match(html, /次の文/)
})

test('prose, images, lists, quotes and code never trigger metadata requests', async () => {
  const link = '[資料](' + url + ')'
  const source = [
    '参考' + link + 'です。',
    '- ' + link,
    '> ' + url,
    '!' + link,
    '~~~\n' + url + '\n~~~',
    '`' + url + '`',
  ].join('\n\n')
  let requests = 0
  const html = await render(source, async () => {
    requests++
    return meta
  })
  assert.equal(requests, 0)
  assert.doesNotMatch(html, /link-card/)
  assert.doesNotMatch(String(preview.processSync(source)), /data-preview/)
})

test('metadata failures preserve usable links and remote titles are plain text', async () => {
  for (const result of [
    null,
    { image: 'data:text/html,abc' },
    { image: 'http://localhost/foo' },
  ]) {
    assert.equal(
      await render(url, async () => result),
      '<p><a href="' + url + '">' + url + '</a></p>',
    )
  }
  assert.match(
    await render(url, async () => {
      throw Error()
    }),
    /<a href=/,
  )
  const html = await render(url, async () => ({
    ...meta,
    title: '<script>alert(1)</script>',
  }))
  assert.doesNotMatch(html, /<script>/)
})

test('relative images, escaped metadata and alternate tags are supported', () => {
  assert.deepEqual(
    parseMetadata(
      '<title>Test &amp; title</title><meta content="/og.png" name="twitter:image">',
      url,
    ),
    { ...meta, title: 'Test & title' },
  )
  assert.deepEqual(
    parseMetadata(
      '<meta property="og:image" content="../og.png"><meta property="og:title" content="記事のタイトル">',
      url,
    ),
    meta,
  )
})

test('reject non-public destinations and recheck each redirect', async () => {
  let calls = 0
  const redirect = async () => {
    calls++
    return Response.redirect('https://127.0.0.1/')
  }
  for (const invalid of [
    'file:///data',
    'http://example.com',
    'https://localhost/',
    'https://127.0.0.1/',
    'https://[::1]/',
    'https://user@example.org',
    'https://admin.nsym.dev',
    'https://example.org:444/',
  ]) {
    assert.equal(await lookupMetadata(invalid, redirect), null)
  }
  assert.equal(calls, 0)
  assert.equal(await lookupMetadata(url, redirect), null)
  assert.equal(calls, 1)
})
