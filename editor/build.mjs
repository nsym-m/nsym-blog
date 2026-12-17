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
