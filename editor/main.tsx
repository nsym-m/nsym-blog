import { createRoot } from 'react-dom/client'
import { App } from './App'
import { createTheme } from './theme'
import { initialDraft } from './draft'

const root = document.getElementById('root')!
const theme = createTheme(window)
createRoot(root).render(
  <App
    initial={initialDraft()}
    theme={theme}
    local={root.hasAttribute('data-local')}
  />,
)
