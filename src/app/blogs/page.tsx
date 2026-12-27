import { Header } from '../../components/Header/Header'
import { ArticleList } from '../../components/ArticleList/ArticleList'
import { getPosts } from '../../lib/posts'
import styles from '../home.module.css'

export const metadata = {
  title: 'Blog | nsym.dev',
  alternates: { canonical: 'https://nsym.dev/blogs' },
  description: 'nsym.dev、Zenn、Qiita に書いた記事の一覧。',
}
export default async function Blog() {
  return (
    <>
      <Header />
      <main className={styles.archive}>
        <ArticleList articles={await getPosts()} />
      </main>
    </>
  )
}
