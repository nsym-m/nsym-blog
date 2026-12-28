'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Cat } from '../Icons/Cat'
import { Zenn } from '../Icons/Zenn'
import type { Post } from '../../lib/posts'
import styles from './ArticleList.module.css'

const normalize = (value: string) => value.normalize('NFKC').toLowerCase()
const platforms = ['nsym.dev', 'Zenn', 'Qiita']
const host = (p: Post) => p.source || 'nsym.dev'
const latest = 8

function CardContent({ post, date }: { post: Post; date: string }) {
  return (
    <>
      <h2>{post.matterData.title}</h2>
      <svg
        className={styles.cardArrow}
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={post.url ? 'M5 19 19 5M6 5h13v13' : 'M3 12h17m-7-7 7 7-7 7'} />
      </svg>
      <div className={styles.cardMeta}>
        <span className={styles.source} data-source={host(post)}>
          <span aria-hidden="true">
            {post.source === 'Zenn' ? (
              <Zenn />
            ) : post.source === 'Qiita' ? (
              <svg
                width="17"
                height="17"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              >
                <circle cx="9.4" cy="9.4" r="7" />
                <path d="m12 14 5 4" />
              </svg>
            ) : (
              <Cat size={18} />
            )}
          </span>
          {host(post)}
        </span>
        <time dateTime={date}>{date.replaceAll('-', '.')}</time>
      </div>
    </>
  )
}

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
          <Link href="/blogs">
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
            placeholder="記事を検索"
            title="タイトル・概要・掲載先を検索"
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
      <div aria-live="polite" className={home ? undefined : styles.cards}>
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
          const className = home ? styles.row : styles.card
          const content = home ? (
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
          ) : (
            <CardContent post={p} date={date} />
          )
          return p.url ? (
            <a
              key={p.id}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className={className}
            >
              {content}
            </a>
          ) : (
            <Link key={p.id} href={'/blogs/' + p.id} className={className}>
              {content}
            </Link>
          )
        })}
      </div>
      {home && results.length > latest && (
        <Link
          className={styles.more}
          href={platform ? '/blogs?source=' + platform : '/blogs'}
        >
          もっと見る →
        </Link>
      )}
    </section>
  )
}
