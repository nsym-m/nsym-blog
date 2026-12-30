import assert from 'node:assert/strict'
import test from 'node:test'
import { saveArticle, deleteArticle, listArticles, readArticle } from './api.ts'

const draft = { title: ' 記事 ', body: '本文\n追記', slug: 'custom-slug' }
const saved = { slug: 'original', sha: 'a'.repeat(40), published: false }

function record(t, status = 200) {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/write/manage')
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'manual')
    assert.equal(init.credentials, 'same-origin')
    assert.equal(init.headers['Content-Type'], 'application/json')
    requests.push(JSON.parse(init.body))
    return Response.json({}, { status })
  })
  return requests
}

test('choose a new URL only for a new article or when publishing a draft', async (t) => {
  const requests = record(t)
  const fields = { title: '記事', body: draft.body, published: true }
  await saveArticle(draft, null, true)
  await saveArticle(draft, saved, true)
  await saveArticle({ ...draft, slug: saved.slug }, saved, true)
  await saveArticle(draft, { ...saved, published: true }, true)
  await saveArticle(draft, saved, false)
  const update = {
    ...fields,
    action: 'update',
    slug: saved.slug,
    sha: saved.sha,
  }
  assert.deepEqual(requests, [
    { ...fields, action: 'create', slug: draft.slug },
    { ...update, action: 'publishAs', newSlug: draft.slug },
    update,
    update,
    { ...update, published: false },
  ])
})

test('library and delete requests send only the identifying fields', async (t) => {
  const requests = record(t)
  await listArticles(new AbortController().signal)
  await readArticle(saved.slug)
  await deleteArticle(saved)
  assert.deepEqual(requests, [
    { action: 'list' },
    { action: 'read', slug: saved.slug },
    { action: 'delete', slug: saved.slug, sha: saved.sha, confirm: saved.slug },
  ])
})

for (const [status, expected] of [
  [401, /再ログイン/],
  [403, /再ログイン/],
  [409, /上書きせず/],
  [413, /大きすぎ/],
  [502, /記事管理/],
]) {
  test(
    'report ' + status + ' without automatically retrying a save',
    async (t) => {
      const requests = record(t, status)
      await assert.rejects(saveArticle(draft, saved, true), expected)
      assert.equal(requests.length, 1)
    },
  )
}
