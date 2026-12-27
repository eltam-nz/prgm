import '@fontsource-variable/archivo/wght.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AccountProvider } from './app/account'
import { AppRouter } from './app/router'
import { mockBackend } from './api/mockBackend'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountProvider backend={mockBackend}>
      <AppRouter />
    </AccountProvider>
  </StrictMode>,
)
