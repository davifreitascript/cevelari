export function podeAutorizarPix(aceiteLegal: boolean | null, aceiteChave: boolean): boolean {
  return aceiteLegal === true && aceiteChave
}

export function mensagemAutorizacaoPix(autorizado: boolean | null): string {
  if (autorizado === true) return 'Chave principal autorizada neste ambiente.'
  if (autorizado === false) return 'A solicitação foi registrada, mas o Pix ainda não está disponível. Confira o aceite, a chave e as configurações.'
  return 'A solicitação foi registrada, mas não foi possível confirmar a disponibilidade do Pix. Atualize a lista para verificar.'
}
