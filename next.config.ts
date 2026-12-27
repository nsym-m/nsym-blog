import type { NextConfig } from 'next'

const cloudflareStaticExport = process.env.CF_STATIC_EXPORT === '1'

const nextConfig: NextConfig = cloudflareStaticExport
  ? {
      output: 'export',
      images: { unoptimized: true },
    }
  : {
      async redirects() {
        return ['/articles/:path*', '/blog/:path*'].map((source) => ({
          source,
          destination: '/blogs/:path*',
          permanent: true,
        }))
      },
    }

export default nextConfig
