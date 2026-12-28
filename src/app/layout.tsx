import '../styles/theme.css'
import '../styles/global.css'
import '../styles/article.css'
import { GA_TRACKING_ID } from "../lib/gtag";
import React, { ReactNode } from 'react'
import ThemeProvider from '../components/Theme/ThemeProvider';

export default function RootLayout({
  children,
}: {
  children: ReactNode
}): React.JSX.Element {
  return (
    <html lang="ja-JP" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="nsym.dev" href="/feed.xml" />
        <meta name="color-scheme" content="light dark" />
        {/* Global Site Tag (gtag.js) - Google Analytics */}
        <script
          async
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${GA_TRACKING_ID}', {
                page_path: window.location.pathname,
              });
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
