import { createContext, useContext } from 'react'

export type OpcoesDialogo = {
  titulo: string
  mensagem: string
  acao?: string
  tom?: 'neutro' | 'aviso' | 'perigo'
  informativo?: boolean
}

export const DialogoContext = createContext<((opcoes: OpcoesDialogo) => Promise<boolean>) | null>(null)

export function useDialogo() {
  const solicitar = useContext(DialogoContext)
  if (!solicitar) throw new Error('DialogoProvider indisponível')
  return solicitar
}
