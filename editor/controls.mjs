import { formatLines, inline, listLine, newline } from './markdown.mjs'

export function setupEditor(field, bar) {
  function apply({ from, to, text, select }) {
    const cursor = from + text.length
    field.focus({ preventScroll: true })
    if (field.value.slice(from, to) === text) return
    field.setSelectionRange(from, to)
    // Keep the browser's native undo history where insertText is supported.
    if (!document.execCommand?.(text ? 'insertText' : 'delete', false, text)) {
      field.setRangeText(text, from, to, 'end')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }
    field.setSelectionRange(...(select ?? [cursor, cursor]))
  }

  function run(action, url) {
    const { value, selectionStart: from, selectionEnd: to } = field
    if (action === 'break') apply(newline(value, from, to, true))
    else if (['bold', 'italic', 'link', 'block', 'code'].includes(action))
      apply(inline(value, from, to, action, url))
    else apply(formatLines(value, from, to, action))
  }

  bar.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault()
  })
  bar.addEventListener('click', (e) => {
    const action = e.target.closest('button')?.dataset.action
    if (action) run(action)
  })
  bar.querySelector('select').onchange = (e) => {
    run(
      '#'.repeat(Number(e.target.value)) + (e.target.value === '0' ? '' : ' '),
    )
    e.target.selectedIndex = 0
  }

  // Software keyboards often send beforeinput without an Enter keydown.
  field.addEventListener('beforeinput', (e) => {
    if (
      !e.cancelable ||
      e.isComposing ||
      !['insertLineBreak', 'insertParagraph'].includes(e.inputType)
    )
      return
    const edit = newline(field.value, field.selectionStart, field.selectionEnd)
    if (
      edit.text === '\n' &&
      edit.from === field.selectionStart &&
      edit.to === field.selectionEnd
    )
      return
    e.preventDefault()
    apply(edit)
  })

  let escapeTab = false
  field.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229 || e.altKey) return
    const escape = escapeTab
    escapeTab = e.key === 'Escape'
    let action
    if (e.metaKey || e.ctrlKey) {
      action = e.shiftKey
        ? { Digit7: 'number', Digit8: 'bullet' }[e.code]
        : { b: 'bold', i: 'italic', k: 'link', e: 'code' }[e.key.toLowerCase()]
    } else if (e.key === 'Enter' && e.shiftKey) action = 'break'
    else if (
      e.key === 'Tab' &&
      !escape &&
      (field.selectionStart !== field.selectionEnd ||
        listLine(field.value, field.selectionStart))
    ) {
      action = e.shiftKey ? 'outdent' : 'indent'
    }
    if (!action) return
    e.preventDefault()
    run(action)
  })

  field.addEventListener('paste', (e) => {
    const { value, selectionStart: from, selectionEnd: to } = field
    if (
      from === to ||
      value.slice(from - 2, from) === '](' ||
      /[\n\[\]]/.test(value.slice(from, to))
    )
      return
    const url = e.clipboardData?.getData('text/plain').trim()
    if (!/^https?:\/\/[^\s<>]+$/i.test(url) || !URL.canParse(url)) return
    e.preventDefault()
    run('link', url.replaceAll('(', '%28').replaceAll(')', '%29'))
  })
}
