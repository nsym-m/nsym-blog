import { getSortedArticlesData } from './articles'
import external from './external-posts.json'
import type { ArticleHeader } from '../models'

export type Post = ArticleHeader & { source?: string; url?: string }

export async function getPosts(): Promise<Post[]> {
  const local = await getSortedArticlesData()
  const other = external.map(({ title, url, source, createdAt }) => ({
    id: url,
    url,
    source,
    excerpt: '',
    matterData: { title, createdAt, published: true },
  }))
  return [...local, ...other].sort((a, b) =>
    b.matterData.createdAt.localeCompare(a.matterData.createdAt),
  )
}
