import assert from 'node:assert/strict'
import { test } from 'node:test'
import { manage } from './manage.mjs'

const draft = {
  action: 'publishAs',
  slug: 'post-123',
  newSlug: 'my-post',
  sha: 'a'.repeat(40),
  title: '更新後のタイトル',
  body: '## 見出し\n\n公開直前の変更',
  published: true,
}

function repository({
  live,
  missing,
  stale,
  occupied,
  truncated,
  race,
  fail,
} = {}) {
  const writes = []
  const file = {
    sha: draft.sha,
    content: Buffer.from(
      [
        '---',
        'title: 下書き',
        'createdAt: "2026-12-01 12:34:00"',
        'category: "blog"',
        'published: ' + Boolean(live),
        '---',
        '',
        '編集中',
      ].join('\n'),
    ).toString('base64'),
  }
  const send = async (url, opts) => {
    const path = url.split('/nsym-m/nsym-blog/')[1]
    if (opts.method === 'GET') {
      if (path === 'contents/articles/post-123/index.md?ref=main')
        return Response.json(file, { status: missing ? 404 : 200 })
      if (path === 'commits?sha=main&per_page=1')
        return Response.json([
          { sha: 'base', commit: { tree: { sha: 'original' } } },
        ])
      assert.equal(path, 'git/trees/original?recursive=1')
      const tree = [
        {
          path: 'articles/post-123/index.md',
          sha: stale ? 'changed' : file.sha,
        },
      ]
      if (occupied)
        tree.push({ path: 'articles/my-post/index.md', sha: 'taken' })
      return Response.json({ tree, truncated })
    }
    const data = JSON.parse(opts.body)
    writes.push({ path, method: opts.method, data })
    if (path === fail) return Response.json({}, { status: 503 })
    if (path === 'git/refs/heads/main')
      return Response.json({}, { status: race ? 422 : 200 })
    const sha = {
      'git/blobs': 'b'.repeat(40),
      'git/trees': 'new-tree',
      'git/commits': 'new-commit',
    }[path]
    assert(sha)
    return Response.json({ sha }, { status: 201 })
  }
  return {
    writes,
    run: (changes = {}) => manage({ ...draft, ...changes }, 'test', send),
  }
}

test('publish a renamed draft in a single non-forced commit with the latest text and original metadata', async () => {
  const { writes, run } = repository()
  assert.deepEqual(await run(), {
    status: 200,
    data: { sha: 'b'.repeat(40), slug: 'my-post', published: true },
  })
  assert.deepEqual(
    writes.map((w) => w.method),
    ['POST', 'POST', 'POST', 'PATCH'],
  )
  const [blob, tree, commit, ref] = writes
  assert.equal(blob.data.encoding, 'base64')
  const md = Buffer.from(blob.data.content, 'base64').toString()
  assert(md.includes('createdAt: "2026-12-01 12:34:00"'))
  assert(md.includes('category: "blog"'))
  assert(md.includes('published: true'))
  assert(md.includes(draft.title))
  assert(md.endsWith(draft.body + '\n'))
  assert.deepEqual(tree.data, {
    base_tree: 'original',
    tree: [
      {
        path: 'articles/post-123/index.md',
        type: 'blob',
        mode: '100644',
        sha: null,
      },
      {
        path: 'articles/my-post/index.md',
        type: 'blob',
        mode: '100644',
        sha: 'b'.repeat(40),
      },
    ],
  })
  assert.equal(commit.data.tree, 'new-tree')
  assert.deepEqual(commit.data.parents, ['base'])
  assert.equal(ref.path, 'git/refs/heads/main')
  assert.deepEqual(ref.data, { sha: 'new-commit', force: false })
})

test('never rename published articles, overwrite another path or act on a stale draft', async () => {
  for (const option of ['live', 'missing', 'stale', 'occupied', 'truncated']) {
    const { run, writes } = repository({ [option]: true })
    assert.equal((await run()).status, option === 'truncated' ? 502 : 409)
    assert.equal(writes.length, 0)
  }
  const { run, writes } = repository()
  assert.equal((await run({ sha: 'c'.repeat(40) })).status, 409)
  assert.equal(writes.length, 0)
})

test('validate both slugs and restrict moves to publication', async () => {
  for (const value of [
    null,
    '../a',
    'b/c',
    '',
    'two--parts',
    'a'.repeat(81),
    '投稿',
  ]) {
    for (const key of ['slug', 'newSlug']) {
      assert.equal((await repository().run({ [key]: value })).status, 422)
    }
  }
  assert.equal((await repository().run({ newSlug: draft.slug })).status, 422)
  assert.equal((await repository().run({ published: false })).status, 422)
})

test('a failed Git write cannot leave the draft half moved or force push over another change', async () => {
  for (const fail of ['git/blobs', 'git/trees', 'git/commits']) {
    const { run, writes } = repository({ fail })
    await assert.rejects(run(), /Cannot create Git object/)
    assert(!writes.some((w) => w.method === 'PATCH'))
  }
  const { run, writes } = repository({ race: true })
  assert.equal((await run()).status, 409)
  assert.equal(writes.length, 4)
  assert.equal(writes.at(-1).data.force, false)
})
