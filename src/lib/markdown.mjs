import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkBreaks from 'remark-breaks'
import remarkRehype from 'remark-rehype'

// Keep paragraph and line break handling identical in the editor and on the blog.
export function markdownToHast() {
  return unified().use(remarkParse).use(remarkBreaks).use(remarkRehype)
}
