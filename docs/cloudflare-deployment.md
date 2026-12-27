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
Workers manages DNS for both custom domains. Do not add A or CNAME records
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

Before merging this change, enable Cloudflare Access with Passkeys and a
self-hosted application covering nsym.dev/write and its descendants. Restrict
the Allow policy to the author’s exact email address. Do not add a bypass.
The first passkey enrollment can require an email code.

Provision the following encrypted secrets on blog-site outside Git:

- EDITOR_ACCESS is a JSON object with issuer (https://TEAM.cloudflareaccess.com
  without trailing slash), aud (the application audience), and email (author).
- BLOG_GITHUB_TOKEN is a fine-grained token for this repository only, with
  Contents read/write. It is separate from the Actions deployment token.

Run the static export before node --test editor/auth.test.mjs. The editor bundle
is imported by the Worker only and must never appear under out/. Verify that
anonymous requests to /write and /write/publish require authentication, public
articles still load, and /write.html is unavailable. Use a phone to enroll and
test the real passkey. The authenticated /write/manage endpoint lists, reads, creates, updates and
deletes articles. Drafts are explicitly saved to GitHub with published set to
false. They remain visible in the public repository and its history.
Check that draft HTML, page data, and OG images are absent after deployment.

### Staged editor move

The profile, /blogs and /blogs/<id> stay on nsym.dev. The Worker redirects legacy /blog and /articles URLs to /blogs. The separate admin configuration is intentionally outside the production workflow until the new hostname is ready.

1. Protect the entire admin.nsym.dev hostname with Cloudflare Access using the same author-only policy. Assign the separate application audience to the blog-admin Worker's EDITOR_ACCESS secret. Set its BLOG_GITHUB_TOKEN secret through the deployment environment. Do not put secrets in this repository.
2. After the normal static build and tests, deploy workers/admin.jsonc. Verify login, assets, a draft round trip and anonymous denial. Update the publishing workflow to rebuild the admin Worker with each site deployment, including the article index.
3. Only after verification, set ADMIN_LIVE=1 on blog-site to redirect the old editor entry point and retire writes through the old hostname. Remove that flag to roll back before removing old bindings. Theme and device-local draft storage are scoped to the hostname.
