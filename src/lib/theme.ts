// Use the visible palette even when the saved preference is absent or "system".
export function themeAction(current: string) {
  return current === 'dark'
    ? ({ next: 'light', label: 'ライトモードに切り替える' } as const)
    : ({ next: 'dark', label: 'ダークモードに切り替える' } as const)
}
