import { memo, useLayoutEffect, useRef } from 'react'
import sanitize from 'rehype-sanitize'
import stringify from 'rehype-stringify'
import { markdownToHast } from '../src/lib/markdown.mjs'
import { markPreviewLinks } from '../src/lib/link-cards.mjs'
import { watchLinkImages } from '../src/lib/link-image.mjs'
import { previewLinks } from './link-preview'

const processor = markdownToHast()
  .use(sanitize)
  .use(markPreviewLinks)
  .use(stringify)
const highlightModule = '/write/highlight.js'

export const Preview = memo(function Preview({
  title,
  body,
}: {
  title: string
  body: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const content = ref.current!
    // Only sanitized output enters this subtree. React owns the container,
    // while syntax highlighting and link cards own the generated descendants.
    content.innerHTML = String(processor.processSync(body))
    content.querySelectorAll('a').forEach((a) => {
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    })
    const stop = watchLinkImages(content)
    void previewLinks(content)
    const blocks = Array.from(
      content.querySelectorAll<HTMLElement>('pre > code[class^="language-"]'),
    )
    if (blocks.length) {
      const module: Promise<typeof import('./highlight')> = import(
        highlightModule
      )
      module.then(({ highlight }) => highlight(blocks)).catch(() => {})
    }
    return stop
  }, [body])
  return (
    <article id="view">
      <h1 className="article-title">{title || '無題'}</h1>
      <div className="article-body" ref={ref} />
    </article>
  )
})
