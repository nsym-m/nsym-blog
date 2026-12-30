import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ThemeButton } from '../src/components/Theme/ThemeButton'
import {
  deleteArticle,
  saveArticle,
  message,
  type Article,
  type Draft,
  type Mode,
} from './api'
import { newDraft, clearImported, type initialDraft } from './draft'
import { run } from './controls'
import { usePreview } from './usePreview'
import { Toolbar, MarkdownHelp } from './Toolbar'
import { Preview } from './Preview'
import { Library, Confirmation } from './Dialogs'
import type { createTheme } from './theme'

type Props = {
  initial: ReturnType<typeof initialDraft>
  theme: ReturnType<typeof createTheme>
  local?: boolean
}
type Notice = { text: string; deployment?: boolean }
export function App({ initial, theme, local = false }: Props) {
  const color = useSyncExternalStore(
    theme.subscribe,
    theme.getSnapshot,
    theme.getSnapshot,
  )
  const [current, setCurrent] = useState<Article | null>(null)
  const [draft, setDraft] = useState<Draft>(initial.draft)
  const imported = useRef(initial.imported)
  const [dirty, setDirty] = useState(!!initial.imported)
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<Mode | 'library' | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [error, setError] = useState('')
  const { title, body, preview, toggle, resetPreview } = usePreview(
    busy || dialog !== null,
  )
  const live = !!current?.published
  const saved = busy
    ? dialog === 'delete'
      ? '削除中…'
      : '保存中…'
    : dirty
      ? '未保存'
      : current
        ? '保存済み'
        : ''
  useEffect(() => {
    if (!dirty && !busy) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, busy])

  function edit(key: 'title' | 'body', value: string) {
    setDraft((old) => ({ ...old, [key]: value }))
    setDirty(true)
    setNotice(null)
  }
  function canLeave() {
    return !busy && (!dirty || confirm('未保存の変更を破棄しますか？'))
  }
  function open(article: Article | null) {
    imported.current = null
    resetPreview()
    setCurrent(article)
    setDraft(
      article
        ? { title: article.title, body: article.body, slug: article.slug }
        : newDraft(),
    )
    setDirty(false)
    setDialog(null)
    setNotice(null)
    setError('')
    if (body.current) body.current.scrollTop = 0
  }
  function prepare(mode: Mode) {
    if (busy) return
    if (
      mode !== 'delete' &&
      (!draft.title.trim() || (mode === 'publish' && !draft.body.trim()))
    ) {
      resetPreview()
      setNotice({
        text:
          mode === 'draft'
            ? 'タイトルを入力してください。'
            : 'タイトルと本文を入力してください。',
      })
      return
    }
    setError('')
    if (mode === 'draft' && !live) void submit(mode, draft.slug)
    else setDialog(mode)
  }
  async function submit(mode: Mode, slug: string) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'delete') {
        if (!current) return
        await deleteArticle(current)
        open(null)
        setNotice({ text: '記事を削除しました。', deployment: true })
      } else {
        const published = mode === 'publish'
        const saved = await saveArticle({ ...draft, slug }, current, published)
        if (imported.current) clearImported(imported.current)
        imported.current = null
        setCurrent({ ...saved, title: draft.title.trim(), body: draft.body })
        setDraft({ ...draft, slug: saved.slug })
        setDirty(false)
        setDialog(null)
        setNotice({
          text: published
            ? '保存しました。公開処理中です。'
            : live
              ? '下書きに戻しました。公開の取り下げを反映中です。'
              : '下書きを保存しました。記事管理から再開できます。',
          deployment: published || live,
        })
      }
      window.scrollTo(0, 0)
    } catch (e) {
      if (dialog) setError(message(e))
      else {
        setNotice({ text: message(e) })
        window.scrollTo(0, 0)
      }
    } finally {
      setBusy(false)
    }
  }
  const dismiss = () => setDialog(null)
  return (
    <main>
      <header>
        <a
          href={local ? '/write' : 'https://nsym.dev/'}
          aria-label="ブログに戻る"
        >
          {local ? 'nsym.dev・ローカル' : 'nsym.dev'}
        </a>
        <ThemeButton
          id="theme"
          dark={color === 'dark'}
          onChange={theme.set}
          disabled={busy}
        />
        <button
          id="library"
          disabled={busy}
          onClick={() => setDialog('library')}
        >
          記事管理
        </button>
      </header>
      <div className="state">
        <span id="badge">{live ? '公開中' : current ? '下書き' : '新規'}</span>
        <span id="saved" role="status">
          {saved}
        </span>
      </div>
      <nav>
        <button
          id="edit"
          disabled={busy}
          aria-pressed={!preview}
          title="執筆に戻る (Esc)"
          aria-keyshortcuts="Escape"
          onClick={() => {
            if (preview) toggle()
          }}
        >
          執筆
        </button>
        <button
          id="preview"
          disabled={busy}
          aria-pressed={preview}
          title="プレビュー切替 (⌘/Ctrl+Enter)"
          aria-keyshortcuts="Meta+Enter Control+Enter"
          onClick={() => {
            if (!preview) toggle()
          }}
        >
          プレビュー
        </button>
        <button id="draft" disabled={busy} onClick={() => prepare('draft')}>
          {live ? '下書きに戻す' : '下書き保存'}
        </button>
        {!local && (
          <button
            id="publish"
            className="primary"
            disabled={busy}
            onClick={() => prepare('publish')}
          >
            {live ? '更新へ' : '公開へ'}
          </button>
        )}
      </nav>
      <div id="result" role="status" hidden={!notice}>
        {notice?.text}
        {notice?.deployment && !local && (
          <a
            href="https://github.com/nsym-m/nsym-blog/actions/workflows/cloudflare.yml"
            target="_blank"
            rel="noopener noreferrer"
          >
            {' '}
            反映状況
          </a>
        )}
      </div>
      <section id="paper" hidden={preview}>
        <input
          ref={title}
          id="title"
          disabled={busy}
          placeholder="記事のタイトル"
          aria-label="タイトル"
          maxLength={100}
          autoComplete="off"
          value={draft.title}
          onChange={(e) => edit('title', e.currentTarget.value)}
        />
        <Toolbar
          disabled={busy}
          onCommand={(command) => run(body.current!, command)}
        />
        <textarea
          ref={body}
          id="body"
          disabled={busy}
          aria-label="本文"
          placeholder="ここから書き始めましょう。Markdown が使えます。"
          spellCheck={false}
          value={draft.body}
          onChange={(e) => edit('body', e.currentTarget.value)}
        />
        <MarkdownHelp />
      </section>
      {preview && <Preview title={draft.title} body={draft.body} />}
      <footer>
        <span id="count">{Array.from(draft.body).length} 文字</span>
        <button
          id="clear"
          disabled={busy}
          onClick={() => {
            if (canLeave()) open(null)
          }}
        >
          ＋ 新規作成
        </button>
        {current && (
          <button
            id="remove"
            className="danger"
            disabled={busy}
            onClick={() => prepare('delete')}
          >
            記事を削除
          </button>
        )}
      </footer>
      {local ? (
        <small>ローカル確認用（下書きはメモリ内のみ・公開不可）</small>
      ) : (
        <a href="/cdn-cgi/access/logout">ログアウト</a>
      )}
      {dialog === 'library' && (
        <Library canLeave={canLeave} onDismiss={dismiss} onOpen={open} />
      )}
      {dialog && dialog !== 'library' && (
        <Confirmation
          mode={dialog}
          live={live}
          title={
            dialog === 'delete' && current ? current.title : draft.title.trim()
          }
          initialSlug={draft.slug}
          busy={busy}
          error={error}
          onDismiss={dismiss}
          onEdit={() => setError('')}
          onSubmit={(slug) => submit(dialog, slug)}
        />
      )}
    </main>
  )
}
