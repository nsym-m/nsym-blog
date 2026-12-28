import { LinkImages } from './LinkImages'
import { getAllArticleIds, getArticle } from '../../../lib/articles'
import Date from '../../../components/Date'
import ContentsLayout from '../../../components/ContentsLayout/ContentsLayout'
import utilStyles from '../../../styles/utils.module.css'
import { Article as IArticle, ArticleIds } from "../../../models"
import { config } from '../../../config'
import { TwitterCircle } from '../../../components/Icons/Twitter';
import Link from 'next/link';
import { Header } from '../../../components/Header/Header';
import { Metadata } from 'next';
import { TableOfContents } from '../../../components/TableOfContents/TableOfContents';

const intent = 'https://twitter.com/intent/tweet/'

export const dynamicParams = false

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticle(id);
  const title = article.header.matterData.title;
  const description = article.header.excerpt;
  const url = `${config.siteUrl}/blogs/${id}`;
  const ogImageUrl = `${config.siteUrl}/og/${id}?v=3`;

  return {
    title: `${title} | ${config.siteTitle}`,
    description,
    alternates: { canonical: url },
    openGraph: {
      url,
      type: 'article',
      title,
      description,
      siteName: config.siteTitle,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
      creator: `@${config.social.twitter}`,
      site: `@${config.social.twitter}`,
    },
  };
}

export default async function Article({ params }: { params: Promise<{ id: string }> }): Promise<React.JSX.Element> {
  const { id } = await params;
  const article: IArticle = await getArticle(id);
  
  const share = new URLSearchParams({
    url: `${config.siteUrl}/blogs/${article.header.id}`,
    text: article.header.matterData.title,
    via: config.social.twitter,
  })
  const sidebar = article.toc.length > 0 ? (
    <TableOfContents items={article.toc} />
  ) : undefined;
  
  const articleHeader = (
    <>
      <h1 className="article-title">{article.header.matterData.title}</h1>
      <div className={utilStyles.lightText}>
        <span className={utilStyles.mgr10}>公開日時：<Date dateString={article.header.matterData.createdAt} /></span>
        {article.header.matterData.updatedAt && (
          <span className={utilStyles.mgr10}>更新日時：<Date dateString={article.header.matterData.updatedAt ?? ''} /></span>
        )}
      </div>
    </>
  );
  
  return (
    <>
      <Header />
      <ContentsLayout narrow sidebar={sidebar} header={articleHeader}>
        <article>
          <div className="article-body" dangerouslySetInnerHTML={{ __html: article.bodyMdText }} />
          <LinkImages />
        </article>
        <div className={utilStyles.links}>
          <a href={intent + "?" + share.toString()} target="_blank" rel="noreferrer">
            <TwitterCircle></TwitterCircle>
          </a>
          <Link href={'/'} className={utilStyles.titleLink}>
            ホームに戻る
          </Link>
        </div>
      </ContentsLayout>
    </>

  )
}

export async function generateStaticParams(): Promise<ArticleIds> {
  return getAllArticleIds().map((article) => ({
    id: article.id
  }))
}
