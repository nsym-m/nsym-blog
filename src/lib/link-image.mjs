// A remote thumbnail can disappear after publication. Keep the title usable.
export function watchLinkImages(container) {
  const hide = ({ target }) => {
    if (target instanceof HTMLImageElement && target.matches('.link-card img')) {
      target.hidden = true
    }
  }
  container.addEventListener('error', hide, true)
  for (const img of container.querySelectorAll('.link-card img')) {
    if (img.complete && !img.naturalWidth) hide({ target: img })
  }
  return () => container.removeEventListener('error', hide, true)
}
