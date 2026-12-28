'use client'

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import Sun from '../Icons/Sun'
import Moon from '../Icons/Moon'
import { themeAction } from '../../lib/theme.mjs'
import styles from './Theme.module.css'

export default function ThemeToggle() {
  const [mounted, setMounted] = useState(false)
  const { resolvedTheme, setTheme } = useTheme()

  useEffect(() => setMounted(true), [])

  // Reserve the tap target while the browser resolves the saved or system theme.
  if (!mounted) return <span className={styles.button} aria-hidden="true" />

  const { next, label } = themeAction(resolvedTheme)
  return (
    <button
      type="button"
      className={styles.button}
      aria-label={label}
      title={label}
      onClick={() => setTheme(next)}
    >
      {next === 'light' ? <Sun /> : <Moon />}
    </button>
  )
}
