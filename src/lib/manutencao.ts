export interface AvisoManutencao {
  ativo: boolean
  mensagem: string
  previsao_fim: string | null
  atualizado_em: string
}

export const mensagemPadrao = 'Estamos realizando uma manutenção. Algumas funcionalidades poderão apresentar instabilidade.'

export function segundosRestantes(previsao: string | null, agora: number): number {
  if (!previsao || !Number.isFinite(agora)) return 0
  const fim = Date.parse(previsao)
  return Number.isFinite(fim) ? Math.max(0, Math.ceil((fim - agora) / 1000)) : 0
}

export function formatarContagem(segundos: number): string {
  // Arredonda para cima para não mostrar 00:00 enquanto ainda houver tempo.
  const total = Number.isFinite(segundos) ? Math.max(0, Math.ceil(segundos / 60)) : 0
  const dias = Math.floor(total / 1440)
  const campos = [Math.floor(total / 60) % 24, total % 60]
  const horario = campos.map(valor => String(valor).padStart(2, '0')).join(':')
  return dias ? `${dias}d ${horario}` : horario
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
