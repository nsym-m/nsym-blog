import Sun from '../Icons/Sun'
import Moon from '../Icons/Moon'
import { themeAction } from '../../lib/theme'

type Props = {
  id?: string
  disabled?: boolean
  dark: boolean
  onChange: (theme: 'dark' | 'light') => void
}

export function ThemeButton({ id, disabled, dark, onChange }: Props) {
  const { next, label } = themeAction(dark ? 'dark' : 'light')
  return (
    <button
      id={id}
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      data-next={next}
      disabled={disabled}
      onClick={() => onChange(next)}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
