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
Only published articles are exported, including their share images.

After verification, run `npx wrangler@4.175.0 deploy` from this directory.
This updates the production Worker `blog-site` at https://nsym.dev.
Workers manages DNS for all three custom domains. Do not add A or CNAME records
for the apex or www. Keep workers.dev and preview URLs disabled.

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
returns 308 to the HTTPS apex. Its custom domain is www.nsym.dev. To deploy it separately, run
`npx wrangler@4.175.0 deploy --config workers/wrangler.jsonc`.

## Private authoring

The self-hosted Cloudflare Access application protects both admin.nsym.dev
(all paths) and nsym.dev/write (including descendants). Use Passkeys with the
author’s exact email in the Allow policy. Keep the same application audience
on both hosts. Do not add a bypass. Initial enrollment may require an email code.

Provision these encrypted secrets on blog-admin outside Git.

- EDITOR_ACCESS is JSON with issuer (https://TEAM.cloudflareaccess.com without
  a trailing slash), aud (application audience), and email (author).
- BLOG_GITHUB_TOKEN grants Contents read/write only on this repository.
  It is separate from the Actions deployment token.

The React and TypeScript editor starts in `editor/main.tsx`. The blog and
editor share the theme button, article styles and Markdown renderer. Each
origin keeps its own theme preference. The editor uses esbuild separately
from the public Next.js export and loads syntax highlighting on demand.

To check editor changes locally, run `npx tsc --noEmit`, then
`node editor/build.mjs` and `node --test editor/*.test.mjs` with Node.js 24.
The generated Worker module also contains the private article index.
Keep it out of browser bundles and the static asset directory.

The workflow rebuilds the editor and article index on each push. After the
static export, run `node --test editor/*.test.mjs`. To deploy the editor on
its own, use `npx wrangler@4.175.0 deploy --config workers/admin.jsonc`.
The editor assets must stay out of out/. Verify that anonymous requests to
admin.nsym.dev and its /write/* endpoints require Access login and that the
author can load the article library after signing in.

With ADMIN_LIVE=1 the public blog-site Worker redirects the old /write entry
to https://admin.nsym.dev/ after Access login and rejects legacy editor APIs.
To roll back while the original secrets are in place, remove ADMIN_LIVE and
redeploy blog-site. Device-local preferences and older local drafts are scoped
to each hostname. Saved repository drafts are shared across the migration.

The authenticated /write/manage endpoint lists, reads, creates, updates and
deletes articles. Drafts saved to GitHub with published set to false remain
visible in the public repository and its history. Verify that draft HTML,
page data, and share images stay out of the static export.
