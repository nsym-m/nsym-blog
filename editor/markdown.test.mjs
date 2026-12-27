import test from 'node:test'
import assert from 'node:assert/strict'
import { formatLines, inline, newline } from './markdown.mjs'
import { unified } from 'unified'
import parse from 'remark-parse'

function apply(value, { from, to, text }) {
  return value.slice(0, from) + text + value.slice(to)
}
function enter(value, hard = false) {
  return apply(value, newline(value, value.length, value.length, hard))
}
function format(value, action, from = 0, to = value.length) {
  return apply(value, formatLines(value, from, to, action))
}
const blocks = (value) => unified().use(parse).parse(value).children

test('continue lists, indentation, quotes and unchecked tasks', () => {
  for (const [input, prefix] of [
    ['- りんご', '- '],
    ['  * 入れ子', '  * '],
    ['\t+ 子', '\t+ '],
    ['09. 前', '10. '],
    ['> 9) 次', '> 10) '],
    ['> > 引用', '> > '],
    ['- [x] 完了', '- [ ] '],
    ['　本文', '　'],
    ['本文', ''],
    ['- - -', ''],
  ])
    assert.equal(enter(input), input + '\n' + prefix)
})

test('empty items end the block before a new paragraph', () => {
  for (const input of ['- 項目', '> 引用', '1. 番号', '- [ ] 確認']) {
    const next = enter(enter(input))
    assert.equal(next, input + '\n\n')
    assert.equal(blocks(next + '本文')[1].type, 'paragraph')
  }
  assert.equal(enter('- '), '')
  assert.equal(enter('> - 一\n> - '), '> - 一\n> \n> ')
})

test('split without losing the rest of the line or adjacent paragraphs', () => {
  const input = '段落\n\n- 🍎と梨\n\n次'
  const at = input.indexOf('と')
  assert.equal(
    apply(input, newline(input, at, at + 1)),
    '段落\n\n- 🍎\n- 梨\n\n次',
  )
  assert.equal(enter('本文\n'), '本文\n\n')
})

test('hard break stays inside the same list item', () => {
  const text = enter('10. 一行目', true) + '二行目'
  assert.equal(text, '10. 一行目  \n    二行目')
  const [list] = blocks(text)
  assert.equal(list.children.length, 1)
  assert.equal(list.children[0].children[0].children[1].type, 'break')
})

test('fenced code keeps literal markers and indentation', () => {
  for (const input of ['```yaml\n  - x', '~~~~\n~~~\n  - x', '```\n  > x'])
    assert.equal(enter(input), input + '\n  ')
  assert.equal(enter('~~~\n~~~\n- 後'), '~~~\n~~~\n- 後\n- ')
})

test('format full lines, retaining empty paragraphs and the unselected next line', () => {
  const text = '一\n二\n\n三'
  const bullets = format(text, 'bullet')
  assert.equal(bullets, '- 一\n- 二\n\n- 三')
  assert.equal(format(bullets, 'bullet'), text)
  assert.equal(format(bullets, 'number'), '1. 一\n2. 二\n\n3. 三')
  assert.equal(format(text, 'quote', 0, 2), '> 一\n二\n\n三')
  assert.equal(format('## 題', '### '), '### 題')
  assert.equal(format('### 題', ''), '題')
})

test('indent uses parent marker width and can be reversed', () => {
  for (const mark of ['- ', '1. ', '10. ']) {
    const text = mark + '親\n- 子'
    const nested = format(text, 'indent', text.length)
    assert.equal(nested, mark + '親\n' + ' '.repeat(mark.length) + '- 子')
    assert.equal(blocks(nested)[0].children[0].children[1].type, 'list')
    assert.equal(format(nested, 'outdent', nested.length), text)
  }
})

test('inline format toggles and link selects its URL placeholder', () => {
  const value = '単語'
  for (const action of ['bold', 'italic', 'code']) {
    const edit = inline(value, 0, 2, action)
    assert.equal(
      apply(edit.text, inline(edit.text, ...edit.select, action)),
      value,
    )
  }
  const link = inline(value, 0, 2, 'link')
  assert.equal(link.text.slice(...link.select), 'https://')
  assert.equal(
    inline(value, 0, 2, 'link', 'https://example.org').text,
    '[単語](https://example.org)',
  )
  assert.equal(inline('```', 0, 3, 'block').text, '````\n```\n````')
})
