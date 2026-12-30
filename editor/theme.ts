type Theme = 'dark' | 'light'

// Keep the editor independent of Next.js and use only this origin's storage.
export function createTheme(win: Window) {
  const system = win.matchMedia('(prefers-color-scheme: dark)')
  let manual: Theme | undefined
  let current: Theme
  const listeners = new Set<() => void>()
  function apply(value: string | null) {
    manual = value === 'light' || value === 'dark' ? value : undefined
    current = manual ?? (system.matches ? 'dark' : 'light')
    win.document.documentElement.dataset.theme = current
    listeners.forEach((listener) => listener())
  }
  function read() {
    let value = null
    try {
      value = win.localStorage.getItem('theme')
    } catch {}
    apply(value)
  }
  read()
  const onSystem = () => {
    if (!manual) apply(null)
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === 'theme' || event.key === null) apply(event.newValue)
  }
  return {
    getSnapshot: () => current,
    subscribe(listener: () => void) {
      listeners.add(listener)
      system.addEventListener('change', onSystem)
      win.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(listener)
        if (!listeners.size) {
          system.removeEventListener('change', onSystem)
          win.removeEventListener('storage', onStorage)
        }
      }
    },
    set(value: Theme) {
      apply(value)
      try {
        win.localStorage.setItem('theme', value)
      } catch {}
    },
  }
}
