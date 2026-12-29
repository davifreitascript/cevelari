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

/** Consulta somente a order fictícia esperada; não altera saldos nem grava registros. */
export async function consultarOrderFicticia(
  orderId: string,
  referencia: string,
  tokenDeTeste: string,
  enviar: typeof fetch,
) {
  if (!/^ORD[A-Za-z0-9_-]{1,100}$/.test(orderId)) throw new Error('Identificador de order inválido')
  criarOrderPixTeste(referencia)
  if (!tokenDeTeste || /[\r\n]/.test(tokenDeTeste)) throw new Error('Credencial de teste ausente ou inválida')
  const resposta = await enviar('https://api.mercadopago.com/v1/orders/' + encodeURIComponent(orderId), {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + tokenDeTeste },
  })
  if (!resposta.ok) throw new Error('Não foi possível consultar a order de teste')
  const dados: unknown = await resposta.json()
  if (!dados || typeof dados !== 'object') throw new Error('Resposta de teste incompatível')
  const order = dados as {
    id?: unknown; external_reference?: unknown; total_amount?: unknown
    status?: string; status_detail?: string
    transactions?: { payments?: Array<{ amount?: unknown; status?: string; status_detail?: string; payment_method?: { id?: string; type?: string } }> }
  }
  const pagamentos = order.transactions?.payments
  if (order.id !== orderId || order.external_reference !== referencia || order.total_amount !== '50.00' ||
      !Array.isArray(pagamentos) || pagamentos.length !== 1 ||
      pagamentos[0].amount !== '50.00' || pagamentos[0].payment_method?.id !== 'pix' ||
      pagamentos[0].payment_method?.type !== 'bank_transfer') {
    throw new Error('Resposta de teste incompatível')
  }
  const estado = statusOrderPixTeste(order)
  const pagamento = pagamentos[0]
  // Um único campo de status não basta para declarar o pagamento aprovado.
  const status = estado === 'aprovado' && !(pagamento.status === 'processed' && pagamento.status_detail === 'accredited')
    ? 'outro' : estado
  return { id: orderId, status }
}
