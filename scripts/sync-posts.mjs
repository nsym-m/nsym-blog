import { readFile, writeFile } from 'node:fs/promises'
import social from '../src/social.json' with { type: 'json' }

const path = new URL('../src/lib/external-posts.json', import.meta.url)
const cache = JSON.parse(await readFile(path, 'utf8'))
const { zenn, qiita } = social

function normalize(source, item) {
  const isZenn = source === 'Zenn'
  if (
    isZenn
      ? item.user?.username !== zenn ||
        item.is_suspending_private ||
        item.suspended_by_publication
      : item.user?.id !== qiita || item.private !== false
  )
    return
  const url = isZenn ? 'https://zenn.dev' + item.path : item.url
  const parsed = new URL(url)
  const allowed = isZenn
    ? /^\/[\w-]+\/articles\/[\w-]+$/
    : /^\/[\w-]+\/items\/[\w-]+$/
  if (
    parsed.origin !== (isZenn ? 'https://zenn.dev' : 'https://qiita.com') ||
    !allowed.test(parsed.pathname) ||
    !item.title?.trim()
  )
    throw Error('Invalid public article')
  const date = Date.parse(isZenn ? item.published_at : item.created_at)
  const createdAt = new Date(date + 9 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
  return {
    source,
    url: parsed.origin + parsed.pathname,
    title: item.title.trim(),
    createdAt,
  }
}

async function collect(source) {
  const z = source === 'Zenn'
  const posts = new Map()
  try {
    for (let page = 1; page <= 100; page++) {
      const url = z
        ? 'https://zenn.dev/api/articles?username=' +
          zenn +
          '&order=latest&count=100&page=' +
          page
        : 'https://qiita.com/api/v2/users/' +
          qiita +
          '/items?page=' +
          page +
          '&per_page=100'
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) })
      if (!res.ok) throw Error('HTTP ' + res.status)
      const data = await res.json()
      const items = z ? data.articles : data
      for (const item of items) {
        const post = normalize(source, item)
        if (post) posts.set(post.url, post)
      }
      if (z ? !data.next_page : items.length < 100) break
    }
    if (!posts.size) throw Error('No public posts returned')
    console.log(source, posts.size)
    return [...posts.values()]
  } catch (error) {
    console.warn(source, error.message, 'Using saved public titles.')
    return cache.filter((p) => p.source === source)
  }
}
const posts = (await Promise.all(['Zenn', 'Qiita'].map(collect))).flat()
await writeFile(path, JSON.stringify(posts, null, 2) + '\n')
