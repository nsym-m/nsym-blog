import test from 'node:test'
import assert from 'node:assert/strict'
import { setupTheme } from './theme.mjs'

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
  const button = { dataset: {}, setAttribute() {} }
  setupTheme(button, win)
  return {
    root, button, saved: () => saved,
    changeSystem(value) {
      media.matches = value
      media.dispatchEvent(new Event('change'))
    },
  }
}

test('follow system until the first tap, including old system settings', () => {
  for (const stored of [null, 'system']) {
    const page = editor(stored, true)
    assert.equal(page.button.dataset.next, 'light')
    page.changeSystem(false)
    assert.equal(page.button.dataset.next, 'dark')
    assert.equal(page.saved(), stored)
    page.button.onclick()
    assert.equal(page.saved(), 'dark')
    assert.equal(page.root.dataset.theme, 'dark')
    page.changeSystem(true)
    page.changeSystem(false)
    assert.equal(page.button.dataset.next, 'light')
    page.button.onclick()
    assert.equal(page.saved(), 'light')
    assert.equal(page.root.dataset.theme, 'light')
  }
})

test('restore an explicit theme and switch it in one tap', () => {
  for (const theme of ['light', 'dark']) {
    const page = editor(theme, theme === 'light')
    assert.equal(page.root.dataset.theme, theme)
    page.button.onclick()
    assert.equal(page.saved(), theme === 'dark' ? 'light' : 'dark')
    assert.equal(page.button.dataset.next, theme)
  }
})
