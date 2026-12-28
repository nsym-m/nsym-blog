'use client'

import { useEffect } from 'react'
import { watchLinkImages } from '../../../lib/link-image.mjs'

export function LinkImages() {
  useEffect(() => watchLinkImages(document), [])
  return null
}
