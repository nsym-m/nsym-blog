export type InlineAction = 'bold' | 'italic' | 'link' | 'block' | 'code'
export type LineAction =
  | 'indent'
  | 'outdent'
  | 'bullet'
  | 'number'
  | 'quote'
  | ''
  | '## '
  | '### '
  | '#### '
export type Edit = {
  from: number
  to: number
  text: string
  select?: [number, number]
}

// Offsets are UTF-16 indices, just like textarea.selectionStart/End.
const list = /^([-+*]|\d{1,9}[.)])([ \t]+)/
const quote = /^(?:[ \t]*>[ \t]?)+/
const heading = /^#{1,6}[ \t]+/
const lineStart = (value: string, at: number) =>
  value.slice(0, at).lastIndexOf('\n') + 1
function lineEnd(value: string, at: number) {
  const end = value.indexOf('\n', at)
  return end < 0 ? value.length : end
}

function parts(line: string) {
  const quotes = line.match(quote)?.[0] ?? ''
  const indent = line.slice(quotes.length).match(/^[ \t　]*/)?.[0] ?? ''
  const content = line.slice(quotes.length + indent.length)
  return { quotes, indent, content, marker: content.match(list) }
}

function fencePrefix(value: string, at: number) {
  let fence = '',
    prefix = ''
  for (const line of value.slice(0, at).split('\n')) {
    const text = line.replace(quote, '').trimStart()
    const run = text.match(/^(?:`{3,}|~{3,})/)?.[0]
    if (!run) continue
    const rest = text.slice(run.length)
    if (fence) {
      if (run.startsWith(fence) && !rest.trim()) fence = ''
    } else if (run[0] !== '`' || !rest.includes('`')) {
      fence = run
      prefix = line.match(quote)?.[0] ?? ''
    }
  }
  return fence ? prefix : null
}

function nextMarker([, symbol, space]: RegExpMatchArray) {
  if (symbol.length === 1) return symbol + space
  const digits = symbol.slice(0, -1)
  return (
    String(Number(digits) + 1).padStart(digits.length, '0') +
    symbol.at(-1) +
    space
  )
}

export function newline(
  value: string,
  from: number,
  to: number,
  hard = false,
): Edit {
  const start = lineStart(value, from)
  const left = value.slice(start, from)
  const right = value.slice(to, lineEnd(value, to))
  const { quotes, indent, content, marker } = parts(left)
  const prefix = quotes + indent
  const insert = (text: string) => ({ from, to, text })
  const code = fencePrefix(value, from)
  if (code !== null) {
    const outer = left.startsWith(code) ? code : ''
    return insert(
      '\n' + outer + (left.slice(outer.length).match(/^[ \t]*/)?.[0] ?? ''),
    )
  }
  const exit = (outer: string) => ({
    from: start,
    to: to + right.length,
    text: outer + (start ? '\n' + outer : ''),
  })
  if (/^(?:-[ \t]*){3,}$|^(?:\*[ \t]*){3,}$/.test(content + right))
    return insert('\n' + prefix)

  if (hard) {
    // Two trailing spaces produce a Markdown line break in both renderers.
    const padding = marker ? ' '.repeat(marker[0].length) : ''
    return insert((content.trim() ? '  ' : '') + '\n' + prefix + padding)
  }
  if (marker) {
    const body = content.slice(marker[0].length)
    const task = body.match(/^\[[ xX]\]([ \t]+)/)
    if (!(body.slice(task?.[0].length ?? 0) + right).trim()) {
      // Leave a blank line before the next paragraph, including in quotes.
      return exit(quotes)
    }
    return insert(
      '\n' + prefix + nextMarker(marker) + (task ? '[ ]' + task[1] : ''),
    )
  }
  if (!content && !right.trim() && prefix) {
    return exit(quotes.replace(/>[ \t]?$/, ''))
  }
  return insert('\n' + prefix)
}

export function listLine(value: string, at: number) {
  return !!parts(value.slice(lineStart(value, at), lineEnd(value, at))).marker
}

export function formatLines(
  value: string,
  from: number,
  to: number,
  action: LineAction,
): Edit {
  const start = lineStart(value, from)
  const end = lineEnd(value, to > from && value[to - 1] === '\n' ? to - 1 : to)
  const lines = value.slice(start, end).split('\n')
  // A nested item must start under its parent's text (e.g. after "10. ").
  let step = 2
  if ((action === 'indent' || action === 'outdent') && start) {
    const first = parts(lines[0])
    let cursor = start
    while (cursor > 0) {
      const end = cursor - 1
      cursor = value.lastIndexOf('\n', end - 1) + 1
      const parent = parts(value.slice(cursor, end))
      if (!parent.marker || parent.quotes !== first.quotes) break
      const difference = first.indent.length - parent.indent.length
      if (action === 'indent') {
        if (difference === 0) step = parent.marker[0].length
        break
      }
      if (difference > 0) {
        step = difference
        break
      }
    }
  }
  const numbered = action === 'number'
  const isList = numbered || action === 'bullet'
  const matches = (line: string) => {
    const { quotes, marker } = parts(line)
    if (action === 'quote') return !!quotes
    return marker && marker[1].length > 1 === numbered
  }
  const remove =
    lines.every((line) => !line.trim() || matches(line)) && lines.some(matches)
  let n = 1
  const result = lines.map((line) => {
    if (!line.trim() && lines.length > 1) return line
    const { quotes, indent, content } = parts(line)
    const prefix = quotes + indent
    if (action === 'indent') return quotes + ' '.repeat(step) + indent + content
    if (action === 'outdent')
      return quotes + indent.slice(indent.startsWith(' ') ? step : 1) + content
    if (action === 'quote')
      return remove ? line.replace(/^([ \t]*)>[ \t]?/, '$1') : '> ' + line
    if (isList) {
      const mark = remove ? '' : numbered ? n++ + '. ' : '- '
      return prefix + mark + content.replace(list, '')
    }
    return prefix + action + content.replace(heading, '')
  })
  const text = result.join('\n')
  if (from !== to)
    return { from: start, to: end, text, select: [start, start + text.length] }
  const cursor = Math.max(start, from + text.length - (end - start))
  return { from: start, to: end, text, select: [cursor, cursor] }
}

export function inline(
  value: string,
  from: number,
  to: number,
  action: InlineAction,
  url = '',
): Edit {
  const selected = value.slice(from, to)
  let before, after
  if (action === 'link') {
    before = '['
    after = '](' + (url || 'https://') + ')'
  } else if (action === 'block') {
    let size = 3
    for (const run of selected.match(/`+/g) ?? [])
      size = Math.max(size, run.length + 1)
    const fence = '`'.repeat(size)
    before = (from && value[from - 1] !== '\n' ? '\n' : '') + fence + '\n'
    after = '\n' + fence + (to < value.length && value[to] !== '\n' ? '\n' : '')
  } else {
    before = after = { bold: '**', italic: '*', code: '`' }[action]
    const insideBold =
      action === 'italic' &&
      value.slice(0, from).endsWith('**') &&
      !value.slice(0, from).endsWith('***')
    if (
      !insideBold &&
      value.slice(0, from).endsWith(before) &&
      value.startsWith(after, to)
    ) {
      const start = from - before.length
      return {
        from: start,
        to: to + after.length,
        text: selected,
        select: [start, start + selected.length],
      }
    }
  }
  const text = before + selected + after
  const start = from + before.length
  if (action === 'link' && selected) {
    const end = from + text.length
    return { from, to, text, select: url ? [end, end] : [end - 9, end - 1] }
  }
  return { from, to, text, select: [start, start + selected.length] }
}
