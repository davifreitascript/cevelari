import './components/ThemeToggle'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import './index.css'
import App from './App'
import RecuperarErro from './components/RecuperarErro'
import { recuperarCarregamentoPainel } from './lib/recuperarCarregamentoPainel'
import ResetNavigationScroll from './components/ResetNavigationScroll'
import TooltipGlobal from './components/TooltipGlobal'
import { AvatarContaProvider } from './context/AvatarContaProvider'
import { AuthProvider } from './context/AuthProvider'
import { ToastProvider } from './context/ToastProvider'
import { DialogoProvider } from './context/DialogoProvider'
import { CentralNotificacoesProvider } from './context/CentralNotificacoesProvider'

window.addEventListener('vite:preloadError', recuperarCarregamentoPainel)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RecuperarErro>
      <BrowserRouter>
        <ResetNavigationScroll />
        <TooltipGlobal />
        <AuthProvider>
          <AvatarContaProvider>
          <ToastProvider>
            <CentralNotificacoesProvider>
              <DialogoProvider><App /></DialogoProvider>
            </CentralNotificacoesProvider>
          </ToastProvider>
          </AvatarContaProvider>
        </AuthProvider>
      </BrowserRouter>
    </RecuperarErro>
  </StrictMode>,
)