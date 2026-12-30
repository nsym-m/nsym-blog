import type { Draft } from './api'
export function newDraft(): Draft {
  const stamp = new Date(Date.now() + 9 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/\D/g, '')
  return {
    title: '',
    body: '',
    slug: 'post-' + stamp + '-' + crypto.randomUUID().slice(0, 6),
  }
}

// Ask once per page load. Only remove an old draft after a successful save.
const key = 'nsym.write.v1'
export function initialDraft() {
  const draft = newDraft()
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const old = JSON.parse(raw)
      if (
        (old?.title || old?.body) &&
        confirm('以前この端末に保存した下書きを開きますか？')
      ) {
        if (typeof old.title === 'string') draft.title = old.title
        if (typeof old.body === 'string') draft.body = old.body
        if (
          typeof old.slug === 'string' &&
          /^[a-z0-9]+(-[a-z0-9]+)*$/.test(old.slug) &&
          old.slug.length <= 80
        )
          draft.slug = old.slug
        return { draft, imported: raw }
      }
    }
  } catch {}
  return { draft, imported: null }
}
export function clearImported(raw: string) {
  try {
    if (localStorage.getItem(key) === raw) localStorage.removeItem(key)
  } catch {}
}
