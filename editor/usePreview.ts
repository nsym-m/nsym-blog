import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { bindKeyboard } from './controls'

type Position = {
  field: HTMLInputElement | HTMLTextAreaElement
  start: number
  end: number
  direction: 'forward' | 'backward' | 'none'
  scroll: number
  page: number
}

// Keep the writing surface mounted to preserve native undo and selection.
export function usePreview(blocked: boolean) {
  const [preview, setPreview] = useState(false)
  const title = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLTextAreaElement>(null)
  const position = useRef<Position | null>(null)
  useEffect(() => bindKeyboard(body.current!), [])

  const toggle = useCallback(() => {
    if (!preview) {
      const field =
        document.activeElement === title.current
          ? title.current!
          : body.current!
      position.current = {
        field,
        start: field.selectionStart ?? 0,
        end: field.selectionEnd ?? 0,
        direction: field.selectionDirection ?? 'none',
        scroll: field.scrollTop,
        page: window.scrollY,
      }
    }
    setPreview(!preview)
  }, [preview])
  useLayoutEffect(() => {
    if (preview) {
      window.scrollTo(0, 0)
      return
    }
    if (!position.current) return
    const { field, start, end, direction, scroll, page } = position.current
    field.focus({ preventScroll: true })
    field.setSelectionRange(start, end, direction)
    field.scrollTop = scroll
    window.scrollTo(0, page)
    position.current = null
  }, [preview])
  useEffect(() => {
    if (blocked) return
    const keydown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.altKey ||
        e.shiftKey
      )
        return
      if (
        !((e.metaKey || e.ctrlKey) && e.key === 'Enter') &&
        !(e.key === 'Escape' && preview)
      )
        return
      e.preventDefault()
      if (!e.repeat) toggle()
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [blocked, preview, toggle])

  function resetPreview() {
    position.current = null
    setPreview(false)
    window.scrollTo(0, 0)
  }
  return { title, body, preview, toggle, resetPreview }
}
