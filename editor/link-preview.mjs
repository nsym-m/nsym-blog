import { toHtml } from 'hast-util-to-html'
import { cardContent } from '../src/lib/link-cards.mjs'

const metadata = new Map()
async function getMetadata(url) {
  const response = await fetch('/write/link-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) return null
  return response.json()
}

// Opening the preview sends only each standalone URL, never the draft text.
export async function previewLinks(content) {
  const links = [...content.querySelectorAll('a[data-preview]')]
  async function update() {
    while (
      links.length &&
      content.isConnected &&
      !content.closest('[hidden]')
    ) {
      const a = links.shift()
      const url = a.getAttribute('href')
      if (!metadata.has(url))
        metadata.set(
          url,
          getMetadata(url).catch(() => null),
        )
      const result = await metadata.get(url)
      if (!result) {
        metadata.delete(url)
        continue
      }
      const children = cardContent(url, a.textContent, result)
      if (!children || !a.isConnected) continue
      a.classList.add('link-card')
      a.innerHTML = toHtml(children)
    }
  }
  await Promise.all(Array.from({ length: Math.min(links.length, 4) }, update))
}
