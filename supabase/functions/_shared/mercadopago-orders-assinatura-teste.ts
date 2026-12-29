// Verificação experimental no servidor; não registra nem altera pagamentos.
// A janela de validade e a deduplicação persistente ainda não estão implementadas.
export function criarVerificadorAssinaturaTeste(secret: string, normalizarId = false) {
  if (!secret) throw new Error('Segredo de teste ausente')
  return async (assinatura: string, requestId: string, orderId: string): Promise<boolean> => {
    if (!assinatura || assinatura.length > 1024 || !requestId || requestId.length > 256 ||
        !/^ORD[A-Za-z0-9_-]{1,100}$/.test(orderId)) return false
    const partes = assinatura.split(',').map(parte => parte.trim().split('='))
    const tempos = partes.filter(parte => parte[0] === 'ts' && parte.length === 2)
    const assinaturas = partes.filter(parte => parte[0] === 'v1' && parte.length === 2)
    if (tempos.length !== 1 || assinaturas.length !== 1 ||
        !/^\d{1,16}$/.test(tempos[0][1]) || !/^[a-f0-9]{64}$/i.test(assinaturas[0][1])) return false
    const recebido = Uint8Array.from(assinaturas[0][1].match(/.{2}/g)!, valor => parseInt(valor, 16))
    const encoder = new TextEncoder()
    const chave = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC', hash:'SHA-256'}, false, ['verify'])
    return await crypto.subtle.verify('HMAC', chave, recebido,
      encoder.encode(`id:${normalizarId ? orderId.toLowerCase() : orderId};request-id:${requestId.trim()};ts:${tempos[0][1]};`))
  }
}
