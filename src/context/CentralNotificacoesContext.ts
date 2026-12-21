import { createContext, useContext } from 'react'
import type { NotificacaoCentral } from '../lib/centralNotificacoes'
import type { ConsultaManutencao } from '../lib/consultarManutencao'

interface CentralContext {
  lista: NotificacaoCentral[]
  lidas: readonly string[]
  marcar: (ids: readonly string[]) => void
  atualizar: () => void
  carregando: boolean
  falha: boolean
  manutencao: ConsultaManutencao | null
}
export const CentralNotificacoesContext = createContext<CentralContext | null>(null)
export function useCentralNotificacoes() {
  const contexto = useContext(CentralNotificacoesContext)
  if (!contexto) throw new Error('CentralNotificacoesProvider ausente')
  return contexto
}
