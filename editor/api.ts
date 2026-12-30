export type Draft = { title: string; body: string; slug: string }
export type Saved = { slug: string; sha: string; published: boolean }
export type Article = Saved & Draft
export type Summary = Pick<Article, 'title' | 'slug' | 'published'> & {
  createdAt: string
  updatedAt?: string
}
export type Mode = 'draft' | 'publish' | 'delete'
type Fields = Draft & { published: boolean }
type Write =
  | (Fields & { action: 'create' })
  | (Fields & { action: 'update'; sha: string })
  | (Fields & {
      action: 'publishAs'
      published: true
      newSlug: string
      sha: string
    })
type Delete = { action: 'delete'; slug: string; confirm: string; sha: string }
type RequestData =
  | Write
  | Delete
  | { action: 'list' }
  | { action: 'read'; slug: string }

function api(
  payload: { action: 'list' },
  signal?: AbortSignal,
): Promise<Summary[]>
function api(payload: { action: 'read'; slug: string }): Promise<Article>
function api(payload: Write): Promise<Saved>
function api(payload: Delete): Promise<void>
async function api(
  payload: RequestData,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(30000)
  const res = await fetch('/write/manage', {
    method: 'POST',
    redirect: 'manual',
    credentials: 'same-origin',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (res.type === 'opaqueredirect' || [401, 403].includes(res.status))
    throw Error(
      'ログイン期限切れです。本文をコピーして再ログインしてください。',
    )
  if (res.status === 409)
    throw Error(
      '同じURLの記事があるか、別の端末で変更されました。上書きせずに停止しました。',
    )
  if (res.status === 413) throw Error('記事のサイズが大きすぎます。')
  if (!res.ok)
    throw Error('処理できませんでした。記事管理で最新の状態をご確認ください。')
  return res.json()
}
export const listArticles = (signal: AbortSignal) =>
  api({ action: 'list' }, signal)
export const readArticle = (slug: string) => api({ action: 'read', slug })
export const deleteArticle = ({ slug, sha }: Saved) =>
  api({ action: 'delete', slug, sha, confirm: slug })
export function saveArticle(
  draft: Draft,
  current: Saved | null,
  published: boolean,
) {
  const fields = { ...draft, title: draft.title.trim(), published }
  if (!current) return api({ ...fields, action: 'create' })
  const { slug, sha } = current
  if (published && !current.published && draft.slug !== slug) {
    return api({
      ...fields,
      action: 'publishAs',
      published: true,
      slug,
      sha,
      newSlug: draft.slug,
    })
  }
  return api({ ...fields, action: 'update', slug, sha })
}
export function message(error: unknown) {
  return error instanceof Error && error.name === 'Error'
    ? error.message
    : '通信結果を確認できません。再送前に記事管理で確認してください。'
}
