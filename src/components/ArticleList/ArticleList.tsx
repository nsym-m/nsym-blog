'use client'

import { useState } from 'react'
import { ArticleHeader } from '../../models'
import { ArticleItem } from '../ArticleItem/ArticleItem'
import styles from './ArticleList.module.css'

const normalize = (value: string) => value.normalize('NFKC').toLowerCase()

export function ArticleList({ articles }: { articles: ArticleHeader[] }) {
  const [query, setQuery] = useState('')
  const [year, setYear] = useState('')
  const years = Array.from(
    new Set(articles.map((a) => a.matterData.createdAt.slice(0, 4))),
  )
  const words = normalize(query).trim().split(/\s+/)
  const matches = articles.filter(({ matterData, excerpt }) => {
    const text = normalize(matterData.title + ' ' + excerpt)
    return (
      matterData.createdAt.startsWith(year) &&
      words.every((word) => text.includes(word))
    )
  })

  return (
    <section aria-label="記事一覧">
      <div className={styles.heading}>
        <h2>記事一覧</h2>
        <span aria-live="polite">{matches.length} 件</span>
        <a href="/feed.xml" type="application/rss+xml">
          RSS 購読
        </a>
      </div>
      <div className={styles.tools} role="search">
        <input
          type="search"
          placeholder="タイトル・概要を検索"
          aria-label="タイトル・概要を検索"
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
      {matches.length === 0 && (
        <p>
          該当する記事がありません。
          <button
            className={styles.reset}
            onClick={() => {
              setQuery('')
              setYear('')
            }}
          >
            条件をクリア
          </button>
        </p>
      )}
      <div className={styles.grid}>
        {matches.map((article) => (
          <ArticleItem key={article.id} article={article} />
        ))}
      </div>
    </section>
  )
}
