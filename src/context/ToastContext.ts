import { createContext, useContext } from 'react'
import type { TipoToast } from '../lib/notificacoesFlutuantes'

export const ToastContext = createContext<((tipo: TipoToast, mensagem: string) => void) | null>(null)

export function useToast() {
  const notificar = useContext(ToastContext)
  if (!notificar) throw new Error('useToast requer ToastProvider')
  return notificar
}
