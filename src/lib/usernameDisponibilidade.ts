export type EstadoUsername = 'vazio' | 'atual' | 'invalido' | 'consultando' | 'disponivel' | 'indisponivel' | 'erro'
export type ResultadoUsername = { perfilId: string; username: string; estado: 'invalido' | 'disponivel' | 'indisponivel' | 'erro' }

export function estadoUsername(username: string, salvo: string, perfilId: string, resultado: ResultadoUsername | null): EstadoUsername {
  if (!username) return 'vazio'
  if (username === salvo) return 'atual'
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return 'invalido'
  return resultado?.perfilId === perfilId && resultado.username === username ? resultado.estado : 'consultando'
}
export function usernameBloqueado(estado: EstadoUsername): boolean {
  return estado === 'invalido' || estado === 'indisponivel' || estado === 'consultando'
}
