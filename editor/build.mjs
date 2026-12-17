import { build } from 'esbuild'
import { copyFile } from 'node:fs/promises'
if (process.env.CF_STATIC_EXPORT === '1') {
  await build({
    entryPoints: ['editor/write.js'],
    bundle: true,
    minify: true,
    outfile: 'out/write.js',
  })
  for (const ext of ['css', 'html'])
    await copyFile('editor/write.' + ext, 'out/write.' + ext)
}
