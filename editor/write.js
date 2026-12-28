import { watchLinkImages } from '../src/lib/link-image.mjs'
import { markPreviewLinks } from '../src/lib/link-cards.mjs'
import { previewLinks } from './link-preview.mjs'
import { setupTheme } from './theme.mjs'
import { setupEditor } from './controls.mjs'
import { markdownToHast } from '../src/lib/markdown.mjs'
import sanitize from 'rehype-sanitize'
import stringify from 'rehype-stringify'

const $ = (id) => document.getElementById(id)

setupTheme($('theme'))
watchLinkImages($('view'))

const repo = 'nsym-m/nsym-blog'
const processor = markdownToHast()
  .use(sanitize)
  .use(markPreviewLinks)
  .use(stringify)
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
let importedDraft = null
let current = null,
  dirty = false,
  busy = false,
  mode = '',
  items = [],
  filter = 'all'
function count() {
  $('count').textContent = Array.from($('body').value).length + ' 文字'
}
function showURL() {
  $('url').textContent = 'https://nsym.dev/blogs/' + $('slug').value
}
function save() {
  dirty = true
  $('result').hidden = true
  $('saved').textContent = '未保存'
  count()
}
for (const id of ['title', 'body']) $(id).oninput = save
$('slug').oninput = () => {
  $('error').textContent = ''
  showURL()
}
window.addEventListener('beforeunload', (e) => {
  if (dirty || busy) {
    e.preventDefault()
    e.returnValue = true
  }
})
setupEditor($('body'), $('bar'))
let writingPosition
function view(preview, restore = false) {
  if (preview && !$('paper').hidden) {
    const field = document.activeElement === $('title') ? $('title') : $('body')
    writingPosition = {
      field,
      selection: [
        field.selectionStart,
        field.selectionEnd,
        field.selectionDirection,
      ],
      scroll: field.scrollTop,
      page: window.scrollY,
    }
  }

  $('paper').hidden = preview
  $('view').hidden = !preview
  $('edit').setAttribute('aria-pressed', String(!preview))
  $('preview').setAttribute('aria-pressed', String(preview))
  if (preview) {
    const h = document.createElement('h1')
    h.className = 'article-title'
    h.textContent = $('title').value || '無題'
    const content = document.createElement('div')
    content.className = 'article-body'
    content.innerHTML = String(processor.processSync($('body').value))
    content.querySelectorAll('a').forEach((a) => {
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    })
    $('view').replaceChildren(h, content)
    previewLinks(content)
    const blocks = content.querySelectorAll('pre > code[class^="language-"]')
    if (blocks.length) {
      import('/write/highlight.js')
        .then(({ highlight }) => highlight(blocks))
        .catch(() => {
          // Keep the sanitized plain code if the optional highlighter fails.
        })
    }
  }
  if (!preview && restore && writingPosition) {
    const { field, selection, scroll, page } = writingPosition
    field.focus({ preventScroll: true })
    field.setSelectionRange(...selection)
    field.scrollTop = scroll
    window.scrollTo(0, page)
  } else window.scrollTo(0, 0)
  if (!preview) writingPosition = null
}
$('preview').onclick = () => view(true)
$('edit').onclick = () => view(false, true)
document.addEventListener('keydown', (e) => {
  if (
    busy ||
    e.defaultPrevented ||
    e.isComposing ||
    e.keyCode === 229 ||
    e.altKey ||
    e.shiftKey ||
    document.querySelector('dialog[open]')
  )
    return
  const toggle = (e.metaKey || e.ctrlKey) && e.key === 'Enter'
  if (!toggle && !(e.key === 'Escape' && !$('view').hidden)) return
  e.preventDefault()
  if (!e.repeat) view($('view').hidden, true)
})
function status() {
  const live = current?.published
  $('badge').textContent = current ? (live ? '公開中' : '下書き') : '新規'
  $('draft').textContent = live ? '下書きに戻す' : '下書き保存'
  $('publish').textContent = live ? '更新へ' : '公開へ'
  $('remove').hidden = !current
  $('saved').textContent = current ? '保存済み' : ''
  count()
}
function openEditor(item) {
  importedDraft = null
  current = item
  $('title').value = item?.title || ''
  $('body').value = item?.body || ''
  $('slug').defaultValue = item?.slug || newSlug()
  dirty = false
  $('result').hidden = true
  status()
  view(false)
}
function canLeave() {
  return !busy && (!dirty || confirm('未保存の変更を破棄しますか？'))
}
function notice(text, link = false) {
  $('result').textContent = text
  $('result').hidden = false
  if (link) {
    const a = document.createElement('a')
    a.href = 'https://github.com/' + repo + '/actions/workflows/cloudflare.yml'
    a.textContent = '反映状況'
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    $('result').append(' ', a)
  }
}
function lock(yes) {
  busy = yes
  for (const el of document.querySelectorAll('button,input,textarea,select'))
    el.disabled = yes
}
async function api(payload) {
  const res = await fetch('/write/manage', {
    method: 'POST',
    redirect: 'manual',
    credentials: 'same-origin',
    signal: AbortSignal.timeout(30000),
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
function message(e) {
  return e.name === 'Error'
    ? e.message
    : '通信結果を確認できません。再送前に記事管理で確認してください。'
}
function render() {
  $('rows').replaceChildren()
  for (const item of items) {
    if (filter !== 'all' && item.published !== (filter === 'live')) continue
    if (
      !item.title.toLowerCase().includes($('find').value.trim().toLowerCase())
    )
      continue
    const row = document.createElement('button')
    const meta = document.createElement('small')
    meta.textContent =
      (item.published ? '公開中' : '下書き') +
      '　' +
      (item.updatedAt || item.createdAt).slice(0, 10)
    row.append(meta, item.title)
    row.onclick = async () => {
      if (!canLeave()) return
      lock(true)
      try {
        const article = await api({ action: 'read', slug: item.slug })
        $('libraryDialog').close()
        openEditor(article)
      } catch (e) {
        $('rows').textContent = message(e)
      } finally {
        lock(false)
      }
    }
    $('rows').append(row)
  }
  if (!$('rows').childElementCount) $('rows').textContent = '記事がありません'
}
$('find').oninput = render
$('filters').onclick = (e) => {
  if (!e.target.dataset.filter) return
  filter = e.target.dataset.filter
  for (const btn of $('filters').children)
    btn.setAttribute('aria-pressed', String(btn === e.target))
  render()
}
$('library').onclick = async () => {
  $('find').value = ''
  $('libraryDialog').showModal()
  $('rows').textContent = '記事を読み込んでいます…'
  lock(true)
  try {
    items = await api({ action: 'list' })
    render()
  } catch (e) {
    $('rows').textContent = message(e)
  } finally {
    lock(false)
  }
}
$('closeList').onclick = () => $('libraryDialog').close()
$('clear').onclick = () => {
  if (canLeave()) openEditor(null)
}
function prepare(next) {
  mode = next
  const del = mode === 'delete',
    draft = mode === 'draft'
  if (
    !del &&
    (!$('title').value.trim() || (!draft && !$('body').value.trim()))
  ) {
    view(false)
    notice('タイトル' + (draft ? '' : 'と本文') + 'を入力してください。')
    return
  }
  // The URL belongs to this confirmation only. Cancelling must not rename
  // a draft or change the target of a later save or delete.
  $('slug').value = current?.slug || $('slug').defaultValue
  $('slug').readOnly = del || !!current?.published
  $('slugHelp').hidden = $('slug').readOnly
  showURL()
  if (draft && !current?.published && $('slug').checkValidity()) return submit()
  if (del) {
    $('heading').textContent = '記事を削除'
    $('hint').textContent =
      '記事ファイルを削除します。未保存の変更も失われます。'
    $('send').textContent = '削除する'
  } else if (draft) {
    const live = current?.published
    $('heading').textContent = live ? '下書きに戻す' : '下書きを保存'
    $('hint').textContent = live
      ? '公開中の記事を取り下げ、今の内容を下書きとして保存します。'
      : '下書き用のURLを入力してください。'
    $('send').textContent = live ? '下書きに戻す' : '保存する'
  } else {
    $('heading').textContent = current?.published
      ? '公開記事を更新'
      : '記事を公開'
    $('hint').textContent = '保存後、数分でブログに反映されます。'
    $('send').textContent = current?.published ? '更新する' : '公開する'
  }
  $('summary').textContent = del ? current.title : $('title').value.trim()
  $('send').classList.toggle('destructive', del)
  $('error').textContent = ''
  $('confirm').showModal()
  if (!$('slug').readOnly) $('slug').select()
}
$('remove').onclick = () => prepare('delete')
$('draft').onclick = () => prepare('draft')
$('publish').onclick = () => prepare('publish')
$('cancel').onclick = () => $('confirm').close()
for (const id of ['confirm', 'libraryDialog'])
  $(id).oncancel = (e) => {
    if (busy) e.preventDefault()
  }
$('form').onsubmit = (e) => {
  e.preventDefault()
  submit()
}
async function submit() {
  if (busy) return
  const slug = current?.slug || $('slug').value
  const title = $('title').value.trim(),
    body = $('body').value
  const del = mode === 'delete',
    published = mode === 'publish',
    wasLive = current?.published
  const rename = published && current && !wasLive && slug !== $('slug').value
  const action = del
    ? 'delete'
    : rename
      ? 'publishAs'
      : current
        ? 'update'
        : 'create'
  $('saved').textContent = del ? '削除中…' : '保存中…'
  $('error').textContent = ''
  lock(true)
  try {
    const result = await api({
      action,
      slug,
      ...(rename ? { newSlug: $('slug').value } : {}),
      sha: current?.sha,
      ...(del ? { confirm: slug } : { title, body, published }),
    })
    $('confirm').close()
    if (importedDraft) {
      try {
        if (localStorage.getItem('nsym.write.v1') === importedDraft)
          localStorage.removeItem('nsym.write.v1')
      } catch {}
      importedDraft = null
    }
    dirty = false
    if (del) {
      openEditor(null)
      notice('記事を削除しました。', true)
    } else {
      current = { ...result, title, body }
      status()
      notice(
        published
          ? '保存しました。公開処理中です。'
          : wasLive
            ? '下書きに戻しました。公開の取り下げを反映中です。'
            : '下書きを保存しました。記事管理から再開できます。',
        published || wasLive,
      )
    }
    window.scrollTo(0, 0)
  } catch (e) {
    $('saved').textContent = dirty ? '未保存' : ''
    if ($('confirm').open) $('error').textContent = message(e)
    else {
      notice(message(e))
      window.scrollTo(0, 0)
    }
  } finally {
    lock(false)
  }
}
openEditor(null)
// Read the previous editor's draft once, without writing new drafts to this device.
try {
  const raw = localStorage.getItem('nsym.write.v1')
  const old = JSON.parse(raw)
  if (
    old &&
    (old.title || old.body) &&
    confirm('以前この端末に保存した下書きを開きますか？')
  ) {
    importedDraft = raw
    $('title').value = old.title || ''
    $('body').value = old.body || ''
    if (old.slug) $('slug').defaultValue = old.slug
    save()
  }
} catch {}
