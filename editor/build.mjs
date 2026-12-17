import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const bundle = await build({
  entryPoints: ['editor/write.js'],
  bundle: true,
  write: false,
  minify: true,
})
const pages = {
  '/write': ['text/html', await readFile('editor/write.html', 'utf8')],
  '/write/app.js': ['text/javascript', bundle.outputFiles[0].text],
  '/write/style.css': ['text/css', await readFile('editor/write.css', 'utf8')],
}
await writeFile(
  'editor/generated.mjs',
  'export default ' + JSON.stringify(pages),
)

// Only served inside the Worker, never copied to the static assets directory.
import { createHash } from 'node:crypto'
import { readdir, appendFile, access } from 'node:fs/promises'
import matter from 'gray-matter'
const index = {}
for (const slug of await readdir('articles')) {
  const file = await readFile('articles/' + slug + '/index.md')
  const sha = createHash('sha1')
    .update('blob ' + file.length + '\0')
    .update(file)
    .digest('hex')
  const { title, createdAt, updatedAt, published } = matter(
    file.toString(),
  ).data
  index[sha] = { title, createdAt, updatedAt, published }
  if (!published && process.env.CF_STATIC_EXPORT === '1') {
    for (const p of [
      'out/articles/' + slug + '.html',
      'out/articles/' + slug + '.txt',
      'out/og/' + slug,
    ]) {
      const exists = await access(p).then(
        () => true,
        () => false,
      )
      if (exists) throw Error('Draft in static output: ' + slug)
    }
  }
}
await appendFile(
  'editor/generated.mjs',
  '\nexport const index=' + JSON.stringify(index),
)
