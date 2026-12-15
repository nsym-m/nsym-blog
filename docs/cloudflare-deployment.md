# Cloudflare Workers Static Assets

The existing Vercel build remains unchanged unless `CF_STATIC_EXPORT=1` is set.

```sh
npm ci
CF_STATIC_EXPORT=1 npm run build
npx wrangler dev
```

Verify the home page, article routes, navigation, 404 responses and `/og/<article-id>` (PNG response). Check the generated `out/` directory before deployment.

For Workers Builds, use the build command `CF_STATIC_EXPORT=1 npm run build` and deploy command `npx wrangler deploy`. Connect the desired production branch only after verifying the build. Set the custom domain in the Cloudflare dashboard. The `workers.dev` endpoint and preview URLs are disabled by default.

Review site metadata and external links separately before changing the public domain. Avoid enabling a new public endpoint until that review is complete.
