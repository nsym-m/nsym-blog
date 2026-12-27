import { getSortedArticlesData } from '../../lib/articles'
import { config } from '../../config'

export const dynamic = 'force-static'

function xml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export async function GET() {
  const articles = await getSortedArticlesData()
  const items = articles.map(({ id, matterData, excerpt }) => {
    const url = config.siteUrl + '/blogs/' + encodeURIComponent(id)
    // Keep the original identifier so existing subscribers don't receive duplicates.
    const guid = config.siteUrl + '/articles/' + encodeURIComponent(id)
    const date = new Date(matterData.createdAt.replace(' ', 'T') + '+09:00')
    return `<item><title>${xml(matterData.title)}</title><link>${url}</link>
      <guid isPermaLink="false">${guid}</guid><pubDate>${date.toUTCString()}</pubDate>
      <description>${xml(excerpt)}</description></item>`
  })
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${xml(config.siteTitle)}</title>
<link>${config.siteUrl}</link><description>${xml(config.description)}</description>
<language>ja</language>${items.join('\n')}</channel></rss>`,
    {
      headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
    },
  )
}
