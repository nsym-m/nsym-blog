// Never forward credentials, private hostnames, IP literals or arbitrary ports.
export function previewURL(value, base) {
  if (!value || typeof value !== 'string' || value.length > 4096) return
  let url
  try {
    url = new URL(value, base)
  } catch {
    return
  }
  const host = url.hostname
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) ||
    /\.(?:local|internal|localhost|home|invalid|test|arpa|onion)$/.test(host) ||
    host === 'admin.nsym.dev'
  )
    return
  return url
}

const text = (value) => ({ type: 'text', value })
const element = (tagName, properties, children = []) => ({
  type: 'element',
  tagName,
  properties,
  children,
})

// Only lines in top-level paragraphs qualify. Keep prose, lists, quotes,
// image links, inline formatting and code exactly as the author wrote them.
export function standaloneLinks(tree) {
  const links = []
  for (const p of tree.children) {
    if (p.tagName !== 'p') continue
    let line = []
    for (const node of [...p.children, null]) {
      if (node && node.tagName !== 'br') {
        if (node.type !== 'text' || node.value.trim()) line.push(node)
        continue
      }
      if (line.length === 1) {
        const item = line[0]
        if (item.type === 'text') {
          const value = item.value.trim()
          if (/^https:\/\/[^\s<>]+$/i.test(value) && previewURL(value)) {
            Object.assign(item, element('a', { href: value }, [text(value)]))
            delete item.value
          }
        }
        if (
          item.tagName === 'a' &&
          item.children.every((n) => n.type === 'text') &&
          previewURL(item.properties.href)
        ) {
          links.push(item)
        }
      }
      line = []
    }
  }
  return links
}

export function cardContent(href, label, metadata) {
  const url = previewURL(href)
  const image = previewURL(metadata?.image)
  if (!url || !image) return
  const title =
    label && label !== href ? label : metadata.title || label || href
  return [
    element('span', { className: ['link-card-copy'] }, [
      element('strong', {}, [text(title)]),
      element('span', { className: ['link-card-host'] }, [text(url.hostname)]),
    ]),
    element('img', {
      src: image.href,
      alt: '',
      loading: 'lazy',
      decoding: 'async',
      referrerPolicy: 'no-referrer',
    }),
  ]
}

export function markPreviewLinks() {
  return (tree) => {
    for (const a of standaloneLinks(tree)) a.properties.dataPreview = ''
  }
}

export function renderLinkCards(lookup) {
  return async (tree) => {
    const links = standaloneLinks(tree)
    const cache = new Map()
    const queue = [...new Set(links.map((a) => a.properties.href))]
    // Bound the impact of unavailable hosts on static builds.
    const deadline = Date.now() + 12000
    async function load() {
      while (queue.length && Date.now() < deadline) {
        const href = queue.shift()
        cache.set(href, await lookup(href).catch(() => null))
      }
    }
    await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, load))
    for (const a of links) {
      const href = a.properties.href
      const content = cardContent(
        href,
        a.children.map((n) => n.value).join(''),
        cache.get(href),
      )
      if (!content) continue
      a.properties.className = ['link-card']
      a.properties.target = '_blank'
      a.properties.rel = ['noopener', 'noreferrer']
      a.children = content
    }
  }
}
