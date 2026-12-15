import type { NextConfig } from 'next'

const cloudflareStaticExport = process.env.CF_STATIC_EXPORT === '1'

const nextConfig: NextConfig = cloudflareStaticExport
  ? {
      output: 'export',
      images: { unoptimized: true },
    }
  : {}

export default nextConfig
