'use client'
import { useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Cat } from '../Icons/Cat'
import ThemeToggle from '../Theme/ThemeToggle'
import styles from './Header.module.css'

export const Header = () => {
  const router = useRouter()
  const search = useCallback(() => {
    const field = document.getElementById('article-search')
    if (field) field.focus()
    else router.push('/blogs#article-search')
  }, [router])
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        !event.isComposing &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        search()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [search])
  return (
    <header className={styles.header}>
      <nav>
        <Link href="/" className={styles.logo}>
          <Cat />
          Home
        </Link>
        <Link href="/blogs">Blog</Link>
        <button
          type="button"
          onClick={search}
          className={styles.search}
          aria-label="記事を検索"
          title="記事を検索（⌘ K）"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
        </button>
        <ThemeToggle />
      </nav>
    </header>
  )
}
