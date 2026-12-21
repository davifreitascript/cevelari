export type TipoToast = 'sucesso' | 'erro' | 'aviso' | 'info'
export type Toast = { id: number; tipo: TipoToast; mensagem: string }

export const limiteToasts = 3
export const duracaoToast: Record<TipoToast, number> = {
  sucesso: 6000, info: 6000, aviso: 10000, erro: 10000,
}

export function adicionarToast(lista: readonly Toast[], novo: Toast): Toast[] {
  // Repetir uma ação renova o tempo da mensagem sem multiplicar cartões.
  return [...lista.filter(t => t.tipo !== novo.tipo || t.mensagem !== novo.mensagem), novo].slice(-limiteToasts)
}
