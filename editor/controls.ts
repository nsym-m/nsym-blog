import {
  formatLines,
  inline,
  listLine,
  newline,
  type Edit,
  type InlineAction,
  type LineAction,
} from './markdown'

export type Command = InlineAction | LineAction | 'break'
function apply(field: HTMLTextAreaElement, { from, to, text, select }: Edit) {
  const cursor = from + text.length
  field.focus({ preventScroll: true })
  if (field.value.slice(from, to) === text) return
  field.setSelectionRange(from, to)
  // Prefer native undo history, including IME and keyboard editing.
  if (!document.execCommand?.(text ? 'insertText' : 'delete', false, text)) {
    field.setRangeText(text, from, to, 'end')
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  field.setSelectionRange(...(select ?? [cursor, cursor]))
}
export function run(field: HTMLTextAreaElement, action: Command, url?: string) {
  const { value, selectionStart: from, selectionEnd: to } = field
  switch (action) {
    case 'break':
      return apply(field, newline(value, from, to, true))
    case 'block':
    case 'bold':
    case 'italic':
    case 'code':
    case 'link':
      return apply(field, inline(value, from, to, action, url))
    default:
      return apply(field, formatLines(value, from, to, action))
  }
}

const shortcuts: Record<string, Command | undefined> = {
  b: 'bold',
  i: 'italic',
  k: 'link',
  e: 'code',
}
const shifted: Record<string, Command | undefined> = {
  Digit7: 'number',
  Digit8: 'bullet',
}

// Native beforeinput supports software keyboards that send no keydown.
export function bindKeyboard(field: HTMLTextAreaElement) {
  const lifetime = new AbortController()
  const { signal } = lifetime
  field.addEventListener(
    'beforeinput',
    (e) => {
      if (
        !e.cancelable ||
        e.isComposing ||
        !['insertLineBreak', 'insertParagraph'].includes(e.inputType)
      )
        return
      const { value, selectionStart: from, selectionEnd: to } = field
      const edit = newline(value, from, to)
      if (edit.text === '\n' && edit.from === from && edit.to === to) return
      e.preventDefault()
      apply(field, edit)
    },
    { signal },
  )
  let escapeTab = false
  field.addEventListener(
    'keydown',
    (e) => {
      if (e.isComposing || e.keyCode === 229 || e.altKey) return
      const leave = escapeTab
      escapeTab = e.key === 'Escape'
      let action: Command | undefined
      if (e.metaKey || e.ctrlKey)
        action = e.shiftKey ? shifted[e.code] : shortcuts[e.key.toLowerCase()]
      else if (e.key === 'Enter' && e.shiftKey) action = 'break'
      else if (
        e.key === 'Tab' &&
        !leave &&
        (field.selectionStart !== field.selectionEnd ||
          listLine(field.value, field.selectionStart))
      )
        action = e.shiftKey ? 'outdent' : 'indent'
      if (!action) return
      e.preventDefault()
      run(field, action)
    },
    { signal },
  )
  field.addEventListener(
    'paste',
    (e) => {
      const { value, selectionStart: from, selectionEnd: to } = field
      if (
        from === to ||
        value.slice(from - 2, from) === '](' ||
        /[\n\[\]]/.test(value.slice(from, to))
      )
        return
      const url = e.clipboardData?.getData('text/plain').trim()
      if (!url || !/^https?:\/\/[^\s<>]+$/i.test(url) || !URL.canParse(url))
        return
      e.preventDefault()
      run(field, 'link', url.replaceAll('(', '%28').replaceAll(')', '%29'))
    },
    { signal },
  )
  return () => lifetime.abort()
}
