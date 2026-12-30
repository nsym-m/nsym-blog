'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { ThemeButton } from './ThemeButton'

export default function ThemeToggle() {
  const [mounted, setMounted] = useState(false)
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => setMounted(true), [])

  // Reserve the tap target while the browser resolves the saved or system theme.
  if (!mounted) return <span className="theme-toggle" aria-hidden="true" />

  return <ThemeButton dark={resolvedTheme === 'dark'} onChange={setTheme} />
}
