import test from 'node:test'
import assert from 'node:assert/strict'
import sanitize from 'rehype-sanitize'
import stringify from 'rehype-stringify'
import { markdownToHast } from '../src/lib/markdown.mjs'

const article = markdownToHast().use(stringify)
const preview = markdownToHast().use(sanitize).use(stringify)

function renders(markdown, expected) {
  for (const renderer of [article, preview]) {
    assert.equal(String(renderer.processSync(markdown)), expected)
  }
}

test('Enter breaks a line and an empty line starts a paragraph', () => {
  for (const eol of ['\n', '\r\n']) {
    renders(
      ['## 見出し', '最初の文。', '次の文。', '', '別の段落。'].join(eol),
      '<h2>見出し</h2>\n<p>最初の文。<br>\n次の文。</p>\n<p>別の段落。</p>',
    )
  }
})

test('inline formatting, quotes and list continuations preserve line breaks', () => {
  renders('**一**\n[二](/blogs)', '<p><strong>一</strong><br>\n<a href="/blogs">二</a></p>')
  renders('> 一\n> 二', '<blockquote>\n<p>一<br>\n二</p>\n</blockquote>')
  for (const ending of ['', '  ', '\\']) {
    renders(
      '- 一' + ending + '\n  続き\n- 二',
      '<ul>\n<li>一<br>\n続き</li>\n<li>二</li>\n</ul>',
    )
  }
})

test('newlines in fenced code and literal tags remain code', () => {
  renders('~~~\n一\n<br />\n二\n~~~', '<pre><code>一\n&#x3C;br />\n二\n</code></pre>')
})
