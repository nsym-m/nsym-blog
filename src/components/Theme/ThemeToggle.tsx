'use client'

import React from 'react'
import Monitor from '../Icons/Monitor'
import Sun from '../Icons/Sun'
import Moon from '../Icons/Moon'
import { Check } from '../Icons/Check'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import styles from './Theme.module.css'

const ThemeToggle = (): React.JSX.Element => {
  const [mounted, setMounted] = useState(false)
  const [mono, setMono] = useState(false)
  function palette(enabled: boolean) {
    document.documentElement.toggleAttribute('data-mono', enabled)
    setMono(enabled)
    try {
      localStorage.setItem('nsym.mono', String(enabled))
    } catch {}
  }
  const { theme, resolvedTheme, themes, setTheme } = useTheme()

  useEffect(() => {
    try {
      palette(localStorage.getItem('nsym.mono') === 'true')
    } catch {}
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="rounded border p-2 dark:border-gray-500">
        <div className="size-6"></div>
      </div>
    )
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          aria-label="カラーテーマを選択する"
          className={styles.button}
          type="button"
        >
          {resolvedTheme === 'light' ? <Sun /> : <Moon />}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Content align="center">
        <DropdownMenu.Group className={styles.group}>
          {themes.map((item) => (
            <DropdownMenu.Item
              className={styles.item}
              key={item}
              onSelect={() => setTheme(item)}
            >
              <span className={styles.themeIcon}>
                {item === 'light' ? (
                  <Sun />
                ) : item === 'system' ? (
                  <Monitor />
                ) : (
                  <Moon />
                )}
                <span className={styles.itemSpan}>{item}</span>
                {item === theme && <Check></Check>}
              </span>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.CheckboxItem
            className={styles.item}
            checked={mono}
            onCheckedChange={palette}
          >
            <span className={styles.itemSpan}>白黒</span>
            <DropdownMenu.ItemIndicator>
              <Check />
            </DropdownMenu.ItemIndicator>
          </DropdownMenu.CheckboxItem>
        </DropdownMenu.Group>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}

export default ThemeToggle
