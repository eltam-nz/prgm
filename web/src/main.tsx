import '@fontsource-variable/nunito/wght.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AccountProvider } from './app/account'
import { AppRouter } from './app/router'
import { httpBackend } from './api/httpBackend'
import { mockBackend } from './api/mockBackend'
import { restoreBackground } from './app/background'
import { isPreview } from './app/mode'

restoreBackground()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountProvider backend={isPreview ? mockBackend : httpBackend}>
      <AppRouter />
    </AccountProvider>
  </StrictMode>,
)
