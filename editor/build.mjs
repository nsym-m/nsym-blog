import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
const bundle = await build({
  entryPoints: ['editor/main.tsx'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  bundle: true,
  write: false,
  minify: true,
})
const highlighter = await build({
  entryPoints: ['editor/highlight.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  minify: true,
})
// Bundle the public theme and article styles inside the authenticated editor.
const styles = await Promise.all(
  ['editor/write.css', 'src/styles/theme.css', 'src/styles/article.css'].map(
    (file) => readFile(file, 'utf8'),
  ),
)
const pages = {
  '/write': ['text/html', await readFile('editor/write.html', 'utf8')],
  '/write/app.js': ['text/javascript', bundle.outputFiles[0].text],
  '/write/highlight.js': ['text/javascript', highlighter.outputFiles[0].text],
  '/write/style.css': ['text/css', styles.join('\n')],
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
      'out/blogs/' + slug + '.html',
      'out/blogs/' + slug + '.txt',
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
