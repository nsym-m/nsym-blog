import React from 'react'
import { AboutMe } from '../components/AboutMe/AboutMe'
import { Header } from '../components/Header/Header'
import styles from './home.module.css'
import { Metadata } from 'next'
import { config } from '../config'
import { getPosts } from '../lib/posts'
import { ArticleList } from '../components/ArticleList/ArticleList'

export const metadata: Metadata = {
  title: `${config.siteTitle}`,
  description: config.description,
  openGraph: {
    type: 'website',
    title: config.siteTitle,
    description: config.description,
    siteName: config.siteTitle,
    images: [`${config.siteUrl}/images/${config.image.avatar}`],
  },
  twitter: {
    card: 'summary',
    title: config.siteTitle,
    description: config.description,
    images: [`${config.siteUrl}/images/${config.image.avatar}`],
    creator: `@${config.social.twitter}`,
    site: `@${config.social.twitter}`,
  },
}

export default async function Home(): Promise<React.JSX.Element> {
  const articles = await getPosts()

  return (
    <>
      <Header />
      <main className={styles.home}>
        <AboutMe />
        <ArticleList articles={articles} home />
      </main>
    </>
  )
}
