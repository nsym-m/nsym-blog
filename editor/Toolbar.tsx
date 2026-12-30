import type { Command } from './controls'

const headings: Record<string, Command | undefined> = {
  '2': '## ',
  '3': '### ',
  '4': '#### ',
  '0': '',
}
type Props = { disabled: boolean; onCommand: (action: Command) => void }
export function Toolbar({ disabled, onCommand }: Props) {
  const control = (action: Command) => ({
    'data-action': action,
    disabled,
    onClick: () => onCommand(action),
  })
  return (
    <div
      onMouseDown={(e) => {
        if (e.target instanceof Element && e.target.closest('button'))
          e.preventDefault()
      }}
      id="bar"
      role="group"
      aria-label="書式"
    >
      <div>
        <select
          aria-label="見出しのレベル"
          disabled={disabled}
          value=""
          onChange={(e) => {
            const command = headings[e.currentTarget.value]
            if (command !== undefined) onCommand(command)
          }}
        >
          <option disabled value="">
            見出し
          </option>
          <option value="2">大見出し（H2）</option>
          <option value="3">中見出し（H3）</option>
          <option value="4">小見出し（H4）</option>
          <option value="0">本文に戻す</option>
        </select>
        <button {...control('bold')} title="太字 (⌘/Ctrl+B)" aria-label="太字">
          <b>B</b>
        </button>
        <button
          {...control('italic')}
          title="斜体 (⌘/Ctrl+I)"
          aria-label="斜体"
        >
          <i>I</i>
        </button>
        <button
          {...control('code')}
          title="インラインコード (⌘/Ctrl+E)"
          aria-label="インラインコード"
        >
          &lt;/&gt;
        </button>
        <button {...control('link')} title="リンク (⌘/Ctrl+K)">
          リンク
        </button>
        <button {...control('block')} title="コードブロック">
          コード
        </button>
      </div>
      <div>
        <button {...control('bullet')} title="箇条書き (⌘/Ctrl+Shift+8)">
          リスト
        </button>
        <button {...control('number')} title="番号付きリスト (⌘/Ctrl+Shift+7)">
          番号
        </button>
        <button {...control('quote')}>引用</button>
        <button
          {...control('outdent')}
          title="字下げを減らす (Shift+Tab)"
          aria-label="字下げを減らす"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M2 3h16M2 17h16M11 8h7M11 12h7M6 7l-3 3 3 3" />
          </svg>
        </button>
        <button
          {...control('indent')}
          title="字下げを増やす (Tab)"
          aria-label="字下げを増やす"
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M2 3h16M2 17h16M11 8h7M11 12h7M3 7l3 3-3 3" />
          </svg>
        </button>
        <button {...control('break')} title="段落内で改行 (Shift+Enter)">
          改行
        </button>
      </div>
    </div>
  )
}
export function MarkdownHelp() {
  return (
    <details>
      <summary>Markdown の書き方とショートカット</summary>
      <p>
        ⌘ + Enter（Windows では Ctrl +
        Enter）で執筆とプレビューを切り替えます。Esc でも執筆に戻れます。
      </p>
      <p>
        本文では Enter で改行し、1行空けると新しい段落になります。
        同じリスト項目の中で改行するには「改行」か Shift + Enter を使います。
      </p>
      <p>
        リストや引用は Enter で続きます。空の項目で Enter
        を押すと終了します。複数行を選んで「リスト」「番号」「引用」を押すとまとめて設定・解除できます。
      </p>
      <p>
        リストや選択範囲の字下げは Tab、戻すときは Shift + Tab。Esc のあとに Tab
        を押すと本文欄から移動できます。
      </p>
      <p>
        ⌘（Windows では Ctrl）と B で太字、I で斜体、E でインラインコード、K
        でリンク。Shift も押しながら 7 で番号、8 で箇条書きになります。
      </p>
      <p>
        HTTPS の URL
        を単独の行に貼ると、リンク先に共有画像がある場合はカードで表示します。
        プレビュー時にリンク先へアクセスします。文中のリンクは通常の表示です。
      </p>
      <p>文字を選んで URL を貼り付けると、その文字がリンクになります。</p>
    </details>
  )
}
