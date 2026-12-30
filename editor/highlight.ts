// Loaded only when a preview contains a fenced block with a language.
// Use the browser's regex engine so the editor doesn't need eval or WebAssembly.
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import theme from '../src/assets/dark-colorblind.json' with { type: 'json' }

const highlighter = createHighlighterCore({
  themes: [
    {
      name: theme.name,
      fg: theme.colors['editor.foreground'],
      bg: theme.colors['editor.background'],
      tokenColors: theme.tokenColors,
    },
  ],
  engine: createJavaScriptRegexEngine({ forgiving: true }),
  langs: [
    import('shiki/langs/typescript.mjs'),
    import('shiki/langs/javascript.mjs'),
    import('shiki/langs/php.mjs'),
    import('shiki/langs/python.mjs'),
    import('shiki/langs/shellscript.mjs'),
    import('shiki/langs/go.mjs'),
    import('shiki/langs/sql.mjs'),
    import('shiki/langs/html.mjs'),
    import('shiki/langs/css.mjs'),
    import('shiki/langs/json.mjs'),
    import('shiki/langs/yaml.mjs'),
  ],
})

export async function highlight(blocks: HTMLElement[]) {
  const shiki = await highlighter
  for (const code of blocks) {
    if (!code.isConnected || !code.parentElement) continue
    const language = code.className.slice('language-'.length)
    const lang = shiki.getLoadedLanguages().includes(language)
      ? language
      : 'text'
    const source = (code.textContent || '').replace(/\n$/, '')
    const { tokens } = shiki.codeToTokens(source, { lang, theme: theme.name })
    const fragment = document.createDocumentFragment()
    for (const line of tokens) {
      const row = document.createElement('span')
      row.dataset.line = ''
      if (!line.length) row.textContent = ' '
      for (const token of line) {
        const span = document.createElement('span')
        span.textContent = token.content
        if (token.color) span.style.color = token.color
        row.append(span)
      }
      if (fragment.childNodes.length) fragment.append('\n')
      fragment.append(row)
    }
    code.parentElement.dataset.language = language
    code.parentElement.tabIndex = 0
    code.dataset.lineNumbers = ''
    code.dataset.lineNumbersMaxDigits = String(String(tokens.length).length)
    code.replaceChildren(fragment)
  }
}
