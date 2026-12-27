'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Post } from '../../lib/posts'
import styles from './ArticleList.module.css'

const normalize = (value: string) => value.normalize('NFKC').toLowerCase()
const platforms = ['nsym.dev', 'Zenn', 'Qiita']
const host = (p: Post) => p.source || 'nsym.dev'
const latest = 8

export function ArticleList({
  articles,
  home = false,
}: {
  articles: Post[]
  home?: boolean
}) {
  const [query, setQuery] = useState('')
  const [year, setYear] = useState('')
  const [platform, setPlatform] = useState('')
  useEffect(() => {
    if (home) return
    const source = new URLSearchParams(location.search).get('source')
    if (source && platforms.includes(source)) setPlatform(source)
    if (location.hash === '#article-search')
      document.getElementById('article-search')?.focus()
  }, [home])
  const years = Array.from(
    new Set(articles.map((a) => a.matterData.createdAt.slice(0, 4))),
  )
  const words = normalize(query).trim().split(/\s+/)
  const matching = articles.filter((p) => {
    const text = normalize([p.matterData.title, p.excerpt, host(p)].join(' '))
    return (
      p.matterData.createdAt.startsWith(year) &&
      words.every((word) => text.includes(word))
    )
  })
  const results = matching.filter((p) => !platform || host(p) === platform)
  const visible = home ? results.slice(0, latest) : results

  return (
    <section className={styles.posts} aria-label="記事一覧">
      <div className={styles.heading}>
        {home ? <h2>最近の記事</h2> : <h1>Blog</h1>}
        {home ? (
          <Link href="/blog">
            すべての記事 <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <a href="/feed.xml">RSS 購読</a>
        )}
      </div>
      {!home && (
        <div className={styles.tools} role="search">
          <input
            id="article-search"
            type="search"
            placeholder="タイトル・概要・掲載先を検索"
            aria-label="記事を検索"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="公開年"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            <option value="">すべての年</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}年
              </option>
            ))}
          </select>
        </div>
      )}
      <div className={styles.platforms} role="group" aria-label="掲載先">
        {['', ...platforms].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === platform}
            onClick={() => setPlatform(name)}
          >
            {name || 'すべて'}
            <small>
              {name
                ? matching.filter((p) => host(p) === name).length
                : matching.length}
            </small>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {!visible.length && (
          <p>
            該当する記事がありません。
            <button
              className={styles.reset}
              onClick={() => {
                setYear('')
                setQuery('')
                setPlatform('')
              }}
            >
              条件をクリア
            </button>
          </p>
        )}
        {visible.map((p) => {
          const date = p.matterData.createdAt.slice(0, 10)
          const content = (
            <>
              <span className={styles.meta}>
                <time dateTime={date}>{date.replaceAll('-', '.')}</time>
                <span>{host(p)}</span>
              </span>
              <strong>{p.matterData.title}</strong>
              <span aria-hidden="true" className={styles.arrow}>
                {p.url ? '↗' : '→'}
              </span>
            </>
          )
          return p.url ? (
            <a
              key={p.id}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.row}
            >
              {content}
            </a>
          ) : (
            <Link key={p.id} href={'/articles/' + p.id} className={styles.row}>
              {content}
            </Link>
          )
        })}
      </div>
      {home && results.length > latest && (
        <Link
          className={styles.more}
          href={platform ? '/blog?source=' + platform : '/blog'}
        >
          もっと見る →
        </Link>
      )}
    </section>
  )
}
