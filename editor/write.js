import { unified } from 'unified'
import parse from 'remark-parse'
import html from 'remark-rehype'
import sanitize from 'rehype-sanitize'
import stringify from 'rehype-stringify'

const $ = (id) => document.getElementById(id)
const draftKey = 'nsym.write.v1'
const repo = 'nsym-m/nsym-blog'
const processor = unified().use(parse).use(html).use(sanitize).use(stringify)
function timestamp() {
  return new Date(Date.now() + 9 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ')
}
function newSlug() {
  return (
    'post-' +
    timestamp().replace(/[-: ]/g, '') +
    '-' +
    crypto.randomUUID().slice(0, 6)
  )
}
$('slug').value = newSlug()
try {
  const draft = JSON.parse(localStorage.getItem(draftKey))
  if (draft) {
    for (const id of ['title', 'body', 'slug']) $(id).value = draft[id]
    $('saved').textContent = '下書きを復元しました'
  }
} catch {
  $('saved').textContent = '自動保存を利用できません'
}
function count() {
  $('count').textContent = Array.from($('body').value).length + ' 文字'
  $('url').textContent = 'nsym.dev/articles/' + $('slug').value
}
count()
function save() {
  count()
  try {
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: $('title').value,
        body: $('body').value,
        slug: $('slug').value,
      }),
    )
    $('saved').textContent = '端末に保存済み'
  } catch {
    $('saved').textContent = '保存失敗・ファイル保存を推奨'
  }
}
for (const id of ['title', 'body', 'slug']) $(id).oninput = save
$('bar').onclick = (e) => {
  const { prefix, end = '' } = e.target.dataset
  if (!prefix) return
  const field = $('body'),
    start = field.selectionStart,
    stop = field.selectionEnd
  const before =
    prefix.endsWith(' ') && start && field.value[start - 1] !== '\n'
      ? '\n' + prefix
      : prefix
  field.setRangeText(before + field.value.slice(start, stop) + end, start, stop)
  field.focus()
  field.setSelectionRange(start + before.length, stop + before.length)
  save()
}
function view(preview) {
  $('paper').hidden = preview
  $('view').hidden = !preview
  $('edit').setAttribute('aria-pressed', String(!preview))
  $('preview').setAttribute('aria-pressed', String(preview))
  if (preview) {
    const h = document.createElement('h1')
    h.textContent = $('title').value || '無題'
    const content = document.createElement('div')
    content.innerHTML = String(processor.processSync($('body').value))
    content.querySelectorAll('a').forEach((a) => {
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    })
    $('view').replaceChildren(h, content)
  }
  window.scrollTo(0, 0)
}
$('preview').onclick = () => view(true)
$('edit').onclick = () => view(false)
function markdown(published) {
  return [
    '---',
    'title: ' + JSON.stringify($('title').value.trim()),
    'createdAt: "' + timestamp() + '"',
    'updatedAt: ""',
    'published: ' + published,
    '---',
    '',
    $('body').value,
    '',
  ].join('\n')
}
$('backup').onclick = () => {
  const a = document.createElement('a')
  a.download = ($('slug').value || 'draft') + '.md'
  a.href = URL.createObjectURL(
    new Blob([markdown(false)], { type: 'text/markdown' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
function reset() {
  $('title').value = $('body').value = ''
  $('slug').value = newSlug()
  try {
    localStorage.removeItem(draftKey)
  } catch {}
  $('saved').textContent = '新しい下書き'
  count()
  view(false)
}
$('clear').onclick = () => {
  if (confirm('この端末の下書きを消して新しい記事を書きますか？')) {
    reset()
    $('result').hidden = true
  }
}
$('publish').onclick = () => {
  for (const id of ['title', 'body']) {
    if (!$(id).value.trim()) {
      view(false)
      $(id).focus()
      $('saved').textContent = 'タイトルと本文を入力してください'
      return
    }
  }
  $('summary').textContent = $('title').value
  $('error').textContent = ''
  $('confirm').showModal()
}
$('cancel').onclick = () => $('confirm').close()
$('confirm').onclose = () => {
  $('key').value = ''
}
$('confirm').oncancel = (e) => {
  if ($('send').disabled) e.preventDefault()
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const slug = $('slug').value
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return
  const token = $('key').value.trim()
  if (!token.startsWith('github_pat_')) {
    $('error').textContent = 'GitHub の Fine-grained token を入力してください。'
    return
  }
  const file = 'articles/' + slug + '/index.md'
  for (const id of ['send', 'cancel', 'slug', 'key']) $(id).disabled = true
  $('error').textContent = 'GitHub に保存中…'
  try {
    const bytes = new TextEncoder().encode(markdown(true))
    let data = ''
    for (const b of bytes) data += String.fromCharCode(b)
    const res = await fetch(
      'https://api.github.com/repos/' + repo + '/contents/' + file,
      {
        method: 'PUT',
        redirect: 'error',
        credentials: 'omit',
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/vnd.github+json',
        },
        body: JSON.stringify({
          branch: 'main',
          message: 'post: ' + $('title').value.trim(),
          content: btoa(data),
        }),
      },
    )
    if (res.status !== 201) {
      $('error').textContent = [409, 422].includes(res.status)
        ? '同じ URL の記事があるか、入力に問題があります。既存の記事は上書きしません。'
        : '保存できませんでした（' +
          res.status +
          '）。トークンの期限とリポジトリの書き込み権限を確認してください。'
      return
    }
    $('confirm').close()
    reset()
    const link = document.createElement('a')
    link.href = '/articles/' + slug
    link.textContent = '記事を開く'
    const runs = document.createElement('a')
    runs.href =
      'https://github.com/' + repo + '/actions/workflows/cloudflare.yml'
    runs.textContent = '公開状況を確認'
    $('result').replaceChildren(
      'GitHub に保存しました。公開処理には数分かかります。 ',
      runs,
      ' ／ ',
      link,
    )
    $('result').hidden = false
    $('result').scrollIntoView()
  } catch {
    $('error').textContent =
      '通信結果を確認できません。再送する前に GitHub の記事一覧をご確認ください。'
  } finally {
    for (const id of ['send', 'cancel', 'slug', 'key']) $(id).disabled = false
  }
}
