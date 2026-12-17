# Cloudflare Workers Static Assets

Use Node.js 24 and npm. The default Next.js build remains available for Vercel.

```sh
npm ci
npm audit
CF_STATIC_EXPORT=1 npm run build
npx wrangler@4.175.0 dev --local
```

Check the home page, article navigation, missing paths (404), and PNG responses at
`/og/<article-id>`. Review the output in `out/` before publishing.
Static exports include direct URLs for articles omitted from the listing.

After verification, run `npx wrangler@4.175.0 deploy` from this directory.
This updates the production Worker `blog-site` at https://nsym.dev.
The route in wrangler.jsonc requires proxied apex DNS records. Keep workers.dev and preview
URLs disabled. Leave www and wildcard records unchanged.

Verify HTTPS, article links, JS/CSS and PNGs on the public hostname.
Use Wrangler rollback for a bad release. Keep the Vercel deployment available
until the migration is confirmed.
