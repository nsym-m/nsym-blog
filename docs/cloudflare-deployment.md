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

## GitHub Actions

Push to main or run Cloudflare production manually from main. The workflow
builds without production credentials. Only the publish step receives the
repository secret CLOUDFLARE_API_TOKEN. Scope it to Workers Scripts edit for
the hosting account and Zone read / Workers Routes edit for nsym.dev.
DNS edit is not needed. Without this secret, pushes only verify the build.
After adding the secret, run the workflow manually to test the first release.

The separate blog-www-redirect Worker preserves paths and queries and
returns 308 to the HTTPS apex. Both www records must be proxied for the
www route to receive traffic. To deploy it separately, run
`npx wrangler@4.175.0 deploy --config workers/wrangler.jsonc`.
