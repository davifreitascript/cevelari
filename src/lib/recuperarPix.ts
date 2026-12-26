// Recovery credentials must never appear in URLs, logs or localStorage.
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const token = /^[a-f0-9]{64}$/
export function codigoRecuperacaoPix(id: string, segredo: string): string | null {
  return uuid.test(id) && token.test(segredo) ? id+'.'+segredo : null
}
export function interpretarRecuperacaoPix(codigo: string) {
  const partes = codigo.trim().split('.')
  if (partes.length !== 2 || !codigoRecuperacaoPix(partes[0],partes[1])) return null
  return {id:partes[0],token:partes[1]}
}
