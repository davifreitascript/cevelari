import './components/ThemeToggle'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import './index.css'
import App from './App'
import ResetNavigationScroll from './components/ResetNavigationScroll'
import { AuthProvider } from './context/AuthProvider'
import { ToastProvider } from './context/ToastProvider'
import { CentralNotificacoesProvider } from './context/CentralNotificacoesProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ResetNavigationScroll />
      <AuthProvider>
        <ToastProvider>
          <CentralNotificacoesProvider>
            <App />
          </CentralNotificacoesProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)