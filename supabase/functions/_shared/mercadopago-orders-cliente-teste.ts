import { criarOrderPixTeste, statusOrderPixTeste } from './mercadopago-orders-teste.ts'

// Somente para ambiente isolado: tokens de produção e teste podem ter o mesmo prefixo.
// O chamador deve confirmar a origem da credencial; não implantar na produção.
export async function criarOrderFicticia(
  referencia: string,
  idempotencia: string,
  tokenDeTeste: string,
  enviar: typeof fetch,
) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idempotencia)) throw new Error('Identificador de tentativa inválido')
  if (!tokenDeTeste || /[\r\n]/.test(tokenDeTeste)) throw new Error('Credencial de teste ausente ou inválida')

  const resposta = await enviar('https://api.mercadopago.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + tokenDeTeste,
      'X-Idempotency-Key': idempotencia,
    },
    body: JSON.stringify(criarOrderPixTeste(referencia)),
  })
  if (!resposta.ok) throw new Error('Mercado Pago recusou a order de teste')
  const dados: unknown = await resposta.json()
  if (!dados || typeof dados !== 'object' || !('id' in dados) ||
      typeof dados.id !== 'string' || !/^ORD[A-Za-z0-9_-]{1,100}$/.test(dados.id)) {
    throw new Error('Resposta de teste inválida')
  }
  const order = dados as { id: string; status?: string; status_detail?: string }
  return { id: order.id, status: statusOrderPixTeste(order) }
}
