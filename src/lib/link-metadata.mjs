import { parse } from 'parse5'
import { previewURL } from './link-cards.mjs'

export function parseMetadata(html, page) {
  const root = parse(html).childNodes.find((n) => n.tagName === 'html')
  const head = root?.childNodes.find((n) => n.tagName === 'head')
  const tags = new Map()
  let title
  for (const node of head?.childNodes || []) {
    if (node.tagName === 'title') title = node.childNodes[0]?.value
    if (node.tagName !== 'meta') continue
    const attrs = Object.fromEntries(node.attrs.map((a) => [a.name, a.value]))
    const key = (attrs.property || attrs.name || '').toLowerCase()
    if (attrs.content && !tags.has(key)) tags.set(key, attrs.content)
  }
  for (const key of [
    'og:image:secure_url',
    'og:image',
    'og:image:url',
    'twitter:image',
    'twitter:image:src',
  ]) {
    const image = previewURL(tags.get(key), page)
    if (image)
      return {
        image: image.href,
        title: (
          tags.get('og:title') ||
          tags.get('twitter:title') ||
          title ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 240),
      }
  }
  return null
}

// Read only the beginning of the document. Never forward cookies or Access headers.
export async function lookupMetadata(href, send = fetch) {
  const signal = AbortSignal.timeout(4500)
  try {
    let url = previewURL(href)
    for (let i = 0; url && i <= 3; i++) {
      url.hash = ''
      const res = await send(url.href, {
        signal,
        redirect: 'manual',
        credentials: 'omit',
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'nsym.dev LinkPreview/1.0',
        },
      })
      if (
        !res.ok ||
        !/^(text\/html|application\/xhtml\+xml)\b/i.test(
          res.headers.get('content-type') || '',
        )
      ) {
        await res.body?.cancel()
        if (![301, 302, 303, 307, 308].includes(res.status)) return null
        url = previewURL(res.headers.get('location'), url)
        continue
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let html = ''
      let remaining = 256 * 1024
      try {
        while (remaining > 0) {
          const { done, value } = await reader.read()
          if (done) break
          html += decoder.decode(value.subarray(0, remaining), { stream: true })
          remaining -= value.length
          const end = html.search(/<\/head\s*>/i)
          if (end >= 0) {
            html = html.slice(0, end)
            break
          }
        }
      } finally {
        await reader.cancel()
      }
      return parseMetadata(html, url)
    }
  } catch {
    // A slow or unavailable website must not prevent publishing an article.
  }
  return null
}
