import { themeAction } from '../src/lib/theme.mjs'

export function setupTheme(button, win = window) {
  const root = win.document.documentElement
  const systemDark = win.matchMedia('(prefers-color-scheme: dark)')
  function applyTheme(preference) {
    if (preference === 'light' || preference === 'dark')
      root.dataset.theme = preference
    else delete root.dataset.theme

    const current = root.dataset.theme || (systemDark.matches ? 'dark' : 'light')
    const { next, label } = themeAction(current)
    button.dataset.next = next
    button.title = label
    button.setAttribute('aria-label', label)
  }
  button.onclick = () => {
    const next = button.dataset.next
    applyTheme(next)
    try {
      win.localStorage.setItem('theme', next)
    } catch {}
  }
  let savedTheme
  try {
    savedTheme = win.localStorage.getItem('theme')
  } catch {}
  applyTheme(savedTheme)
  systemDark.addEventListener('change', () => {
    if (!root.dataset.theme) applyTheme()
  })
  win.addEventListener('storage', (event) => {
    if (event.key === 'theme' || event.key === null) applyTheme(event.newValue)
  })
}
