import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  listArticles,
  readArticle,
  message,
  type Summary,
  type Article,
  type Mode,
} from './api'

type DialogProps = {
  id: string
  busy: boolean
  onDismiss: () => void
  children: ReactNode
}
function Dialog({ id, busy, onDismiss, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      id={id}
      ref={ref}
      aria-labelledby={id + '-title'}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onDismiss()
      }}
    >
      {children}
    </dialog>
  )
}

const filters = { all: 'すべて', draft: '下書き', live: '公開中' }
type LibraryProps = {
  onDismiss: () => void
  canLeave: () => boolean
  onOpen: (article: Article) => void
}
export function Library({ onDismiss, canLeave, onOpen }: LibraryProps) {
  const [items, setItems] = useState<Summary[] | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    listArticles(controller.signal)
      .then(setItems)
      .catch((e) => {
        if (!controller.signal.aborted) setError(message(e))
      })
    return () => controller.abort()
  }, [])
  async function open(slug: string) {
    if (reading || !canLeave()) return
    setReading(true)
    setError('')
    try {
      onOpen(await readArticle(slug))
    } catch (e) {
      setError(message(e))
      setReading(false)
    }
  }
  const results = items?.filter(
    (item) =>
      (filter === 'all' || item.published === (filter === 'live')) &&
      item.title.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <Dialog id="libraryDialog" busy={reading} onDismiss={onDismiss}>
      <div className="actions">
        <h2 id="libraryDialog-title">記事管理</h2>
        <button id="closeList" disabled={reading} onClick={onDismiss}>
          閉じる
        </button>
      </div>
      <input
        id="find"
        type="search"
        placeholder="タイトルで検索"
        aria-label="記事を検索"
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
      />
      <div id="filters">
        {Object.entries(filters).map(([key, label]) => (
          <button
            key={key}
            data-filter={key}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="rows" aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {!results
          ? !error && '記事を読み込んでいます…'
          : !results.length
            ? '記事がありません'
            : results.map((item) => (
                <button
                  key={item.slug}
                  disabled={reading}
                  onClick={() => open(item.slug)}
                >
                  <small>
                    {item.published ? '公開中' : '下書き'}　
                    {(item.updatedAt || item.createdAt).slice(0, 10)}
                  </small>
                  {item.title}
                </button>
              ))}
      </div>
    </Dialog>
  )
}

type ConfirmProps = {
  mode: Mode
  live: boolean
  title: string
  initialSlug: string
  busy: boolean
  error: string
  onDismiss: () => void
  onSubmit: (slug: string) => void
  onEdit: () => void
}
export function Confirmation({
  mode,
  live,
  title,
  initialSlug,
  busy,
  error,
  onDismiss,
  onSubmit,
  onEdit,
}: ConfirmProps) {
  const [slug, setSlug] = useState(initialSlug)
  const ref = useRef<HTMLInputElement>(null)
  const editable = mode === 'publish' && !live
  const deleting = mode === 'delete'
  const heading = deleting
    ? '記事を削除'
    : mode === 'draft'
      ? '下書きに戻す'
      : live
        ? '公開記事を更新'
        : '記事を公開'
  const hint = deleting
    ? '記事ファイルを削除します。未保存の変更も失われます。'
    : mode === 'draft'
      ? '公開中の記事を取り下げ、今の内容を下書きとして保存します。'
      : '保存後、数分でブログに反映されます。'
  const action = deleting
    ? '削除する'
    : mode === 'draft'
      ? '下書きに戻す'
      : live
        ? '更新する'
        : '公開する'
  useLayoutEffect(() => {
    if (editable) ref.current?.select()
  }, [editable])
  return (
    <Dialog id="confirm" busy={busy} onDismiss={onDismiss}>
      <form
        id="form"
        onSubmit={(e) => {
          e.preventDefault()
          onSubmit(slug)
        }}
      >
        <h2 id="confirm-title">{heading}</h2>
        <p id="summary">{title}</p>
        <label>
          記事のURL（末尾）
          <input
            ref={ref}
            id="slug"
            aria-describedby="slugHelp url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="半角の小文字英数字をハイフンで区切って入力してください"
            maxLength={80}
            autoComplete="off"
            readOnly={!editable}
            disabled={busy}
            value={slug}
            onChange={(e) => {
              setSlug(e.currentTarget.value)
              onEdit()
            }}
          />
        </label>
        <small id="slugHelp" hidden={!editable}>
          半角の英小文字・数字・ハイフンで80文字以内（例：my-first-post）
        </small>
        <small id="url" dir="ltr">
          https://nsym.dev/blogs/{slug}
        </small>
        <p id="hint">{hint}</p>
        <p id="error" role="alert">
          {error}
        </p>
        <div className="actions">
          <button id="cancel" type="button" disabled={busy} onClick={onDismiss}>
            戻る
          </button>
          <button
            id="send"
            disabled={busy}
            className={deleting ? 'primary destructive' : 'primary'}
          >
            {action}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
