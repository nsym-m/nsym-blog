import test from 'node:test'
import assert from 'node:assert/strict'
import { createTheme } from './theme.ts'
import { themeAction } from '../src/lib/theme.ts'

function editor(saved, dark) {
  const media = new EventTarget()
  media.matches = dark
  const root = { dataset: {} }
  const win = Object.assign(new EventTarget(), {
    document: { documentElement: root },
    matchMedia: () => media,
    localStorage: {
      getItem: () => saved,
      setItem: (key, value) => {
        assert.equal(key, 'theme')
        saved = value
      },
    },
  })
  const theme = createTheme(win)
  const action = () => themeAction(theme.getSnapshot())
  let next = action().next
  const unsubscribe = theme.subscribe(() => {
    next = action().next
  })
  return {
    root,
    unsubscribe,
    next: () => next,
    click: () => theme.set(next),
    saved: () => saved,
    changeSystem(value) {
      media.matches = value
      media.dispatchEvent(new Event('change'))
    },
  }
}

test('follow system until the first tap, including old system settings', () => {
  for (const stored of [null, 'system']) {
    const page = editor(stored, true)
    assert.equal(page.next(), 'light')
    page.changeSystem(false)
    assert.equal(page.next(), 'dark')
    assert.equal(page.saved(), stored)
    page.click()
    assert.equal(page.saved(), 'dark')
    assert.equal(page.root.dataset.theme, 'dark')
    page.changeSystem(true)
    page.changeSystem(false)
    assert.equal(page.next(), 'light')
    page.click()
    assert.equal(page.saved(), 'light')
    assert.equal(page.root.dataset.theme, 'light')
  }
})

test('restore an explicit theme and switch it in one tap', () => {
  for (const theme of ['light', 'dark']) {
    const page = editor(theme, theme === 'light')
    assert.equal(page.root.dataset.theme, theme)
    page.click()
    assert.equal(page.saved(), theme === 'dark' ? 'light' : 'dark')
    assert.equal(page.next(), theme)
  }
})

test('each origin keeps its own preference while using the same system fallback', () => {
  const a = editor(null, true)
  const b = editor(null, true)
  assert.equal(a.root.dataset.theme, 'dark')
  assert.equal(b.root.dataset.theme, 'dark')
  a.click()
  assert.equal(a.root.dataset.theme, 'light')
  assert.equal(b.saved(), null)
  assert.equal(b.root.dataset.theme, 'dark')
  b.changeSystem(false)
  assert.equal(b.root.dataset.theme, 'light')
  b.click()
  assert.equal(b.saved(), 'dark')
  assert.equal(a.saved(), 'light')
})

test('unmounting the editor releases media listeners', () => {
  const page = editor(null, false)
  page.unsubscribe()
  page.changeSystem(true)
  assert.equal(page.root.dataset.theme, 'light')
})
