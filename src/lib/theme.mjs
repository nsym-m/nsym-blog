// Use the visible palette even when the saved preference is absent or "system".
export function themeAction(current) {
  return current === 'dark'
    ? { next: 'light', label: 'ライトモードに切り替える' }
    : { next: 'dark', label: 'ダークモードに切り替える' }
}
