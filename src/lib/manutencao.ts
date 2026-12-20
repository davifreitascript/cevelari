export interface AvisoManutencao {
  ativo: boolean
  mensagem: string
  previsao_fim: string | null
  atualizado_em: string
}

export const mensagemPadrao = 'Estamos realizando uma manutenção. Algumas funcionalidades poderão apresentar instabilidade.'

const fusoOperacao = 'America/Sao_Paulo'
const dataBrasilia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: fusoOperacao, day: '2-digit', month: '2-digit', year: 'numeric',
})
const horaBrasilia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: fusoOperacao, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function formatarPrevisaoFim(previsao: string | null, agora: number): string | null {
  if (!previsao || !Number.isFinite(agora)) return null
  const fim = Date.parse(previsao)
  if (!Number.isFinite(fim) || fim <= agora) return null

  const horario = horaBrasilia.format(fim)
  const data = dataBrasilia.format(fim)
  return data === dataBrasilia.format(agora) ? horario : `${data} às ${horario}`
}

export function paraDataLocal(previsao: string | null): string {
  if (!previsao) return ''
  const data = new Date(previsao)
  if (!Number.isFinite(data.getTime())) return ''
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}T${dois(data.getHours())}:${dois(data.getMinutes())}`
}

export function validarPrevisao(valor: string, agora: number): string | null {
  const data = new Date(valor)
  return Number.isFinite(data.getTime()) && data.getTime() > agora ? data.toISOString() : null
}
