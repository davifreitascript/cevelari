import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

interface AuthContextType {
  session: Session | null
  loading: boolean
  isModerador: boolean
  moderadorLoading: boolean
  isAdmin: boolean
  adminLoading: boolean
  isFormando: boolean
  formandoId: string | null
  formandoLoading: boolean
  mfaLoading: boolean
  mfaConfigurado: boolean
  mfaVerificado: boolean
  mfaErro: boolean
  atualizarMfa: () => void
  signIn: (email: string, password: string) => Promise<void>
  signInWithGoogle: (area?: 'admin' | 'formando') => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider')
  }

  return context
}
