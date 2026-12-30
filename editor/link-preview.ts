import { toHtml } from 'hast-util-to-html'
import { cardContent } from '../src/lib/link-cards.mjs'

type Metadata = { image: string; title: string }
const metadata = new Map<string, Promise<Metadata | null>>()
async function getMetadata(url: string): Promise<Metadata | null> {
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
export async function previewLinks(content: HTMLElement) {
  const links = Array.from(
    content.querySelectorAll<HTMLAnchorElement>('a[data-preview]'),
  )
  async function update() {
    while (
      links.length &&
      content.isConnected &&
      !content.closest('[hidden]')
    ) {
      const a = links.shift()!
      const url = a.getAttribute('href')
      if (!url) continue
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
      a.innerHTML = toHtml(children as import('hast').Element[])
    }
  }
  await Promise.all(Array.from({ length: Math.min(links.length, 4) }, update))
}
