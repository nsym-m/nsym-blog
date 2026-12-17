import { parse } from 'yaml'
import { index } from './generated.mjs'
const valid = (s) =>
  typeof s === 'string' && s.length <= 80 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)
const result = (status, data) => ({ status, data })
function read(file) {
  const bytes = Uint8Array.from(atob(file.content), (c) => c.charCodeAt(0))
  const text = new TextDecoder().decode(bytes)
  const parts = /^---\r?\n([\s\S]*?)\r?\n---\r?\n(?:\r?\n)?/.exec(text)
  if (!parts) throw Error('Invalid article')
  const meta = parse(parts[1])
  return {
    meta,
    body: text.slice(parts[0].length).replace(/\r?\n$/, ''),
    sha: file.sha,
  }
}
export async function manage(data, token, send) {
  const { action, slug, title, body, sha, published } = data ?? {}
  const api = (path, method = 'GET', payload) =>
    send('https://api.github.com/repos/nsym-m/nsym-blog/' + path, {
      method,
      redirect: 'manual',
      headers: {
        'User-Agent': 'nsym-blog-editor',
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        Accept: 'application/vnd.github+json',
        'Cache-Control': 'no-cache',
      },
      body: payload ? JSON.stringify(payload) : undefined,
    })
  const pathFor = (id) => 'contents/articles/' + id + '/index.md'
  const load = async (id) => {
    const res = await api(pathFor(id) + '?ref=main')
    if (!res.ok) throw Error('Cannot read article')
    const { meta, sha, body } = read(await res.json())
    return {
      meta,
      slug: id,
      sha,
      body,
      title: meta.title,
      published: meta.published,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
    }
  }
  if (action === 'list') {
    const res = await api('git/trees/main?recursive=1')
    if (!res.ok) return result(502)
    const { tree, truncated } = await res.json()
    if (truncated) return result(502)
    const list = []
    for (const file of tree) {
      const id = /^articles\/([^/]+)\/index\.md$/.exec(file.path)?.[1]
      if (!valid(id) || file.type !== 'blob') continue
      // Only articles changed since the last deploy need an extra GitHub request.
      const item = index[file.sha] ?? (await load(id))
      const { title, published, createdAt, updatedAt } = item
      list.push({ slug: id, title, published, createdAt, updatedAt })
    }
    return result(
      200,
      list.sort((a, b) =>
        (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt),
      ),
    )
  }
  if (!valid(slug) || !['read', 'create', 'update', 'delete'].includes(action))
    return result(422)
  if (action === 'read') {
    const { meta, ...article } = await load(slug)
    return result(200, article)
  }
  const create = action === 'create'
  if (!create && !(typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha)))
    return result(422)
  const commit = { branch: 'main', ...(!create ? { sha } : {}) }
  if (action === 'delete') {
    if (data.confirm !== slug) return result(422)
    const res = await api(pathFor(slug), 'DELETE', {
      ...commit,
      message: 'delete: ' + slug,
    })
    return result(
      res.status === 200
        ? 200
        : [404, 409, 422].includes(res.status)
          ? 409
          : 502,
    )
  }
  if (
    typeof published !== 'boolean' ||
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 100 ||
    /[\r\n\0]/.test(title) ||
    typeof body !== 'string' ||
    (published && !body.trim()) ||
    body.length > 200000 ||
    body.includes('\0')
  )
    return result(422)
  const date = new Date(Date.now() + 9 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
  const prev = create ? null : await load(slug)
  if (prev && prev.sha !== sha) return result(409)
  const meta = {
    ...prev?.meta,
    title: title.trim(),
    createdAt: prev?.createdAt || date,
    updatedAt: create ? '' : date,
    published,
  }
  const lines = Object.entries(meta).map(
    ([k, v]) => k + ': ' + JSON.stringify(v),
  )
  const md = ['---', ...lines, '---', '', body, ''].join('\n')
  const bytes = new TextEncoder().encode(md)
  if (bytes.length > 524288) return result(413)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  const res = await api(pathFor(slug), 'PUT', {
    ...commit,
    message: (published ? 'post: ' : 'draft: ') + meta.title,
    content: btoa(binary),
  })
  if (!res.ok) return result([409, 422].includes(res.status) ? 409 : 502)
  const saved = await res.json()
  return result(res.status, { sha: saved.content.sha, slug, published })
}
