import { consultarOrderFicticia } from './mercadopago-orders-cliente-teste.ts'

// Exclusivo para laboratório: o chamador deve usar o projeto Supabase isolado.
// As funções abaixo não atualizam contribuições ou saldos.
type RespostaRpc = { data: unknown; error: unknown }
type BancoTeste = { rpc: (nome: string, args?: Record<string, unknown>) => PromiseLike<RespostaRpc> }
type Verificador = (assinatura: string, requisicaoId: string, orderId: string) => Promise<boolean>

export async function receberWebhookNaFila(req: Request, banco: BancoTeste, verificar: Verificador) {
  if (req.method !== 'POST') return { status: 405, resultado: 'metodo_invalido' }
  const ids = new URL(req.url).searchParams.getAll('data.id')
  const assinatura = req.headers.get('x-signature')
  const requestId = req.headers.get('x-request-id')
  if (ids.length !== 1 || !/^ORD[A-Za-z0-9_-]{1,100}$/.test(ids[0]) ||
      !assinatura || !requestId || !/^[A-Za-z0-9_-]{1,128}$/.test(requestId)) {
    return { status: 400, resultado: 'notificacao_invalida' }
  }
  let valida = false
  try { valida = await verificar(assinatura, requestId, ids[0]) } catch { /* falha fechada */ }
  if (!valida) return { status: 401, resultado: 'assinatura_invalida' }
  const corpo: unknown = await req.json().catch(() => null)
  if (!corpo || typeof corpo !== 'object') return { status: 400, resultado: 'notificacao_invalida' }
  const evento = corpo as {type?: unknown; live_mode?: unknown; data?: {id?: unknown}}
  if (evento.type !== 'order' || evento.live_mode !== false || evento.data?.id !== ids[0]) {
    return { status: 400, resultado: 'notificacao_invalida' }
  }
  try {
    // O request-id faz parte da assinatura; não confiamos em IDs do corpo.
    const r = await banco.rpc('mp_teste_receber_evento', {p_evento_id: requestId, p_order_id: ids[0]})
    if (r.error || r.data !== true) return { status: 503, resultado: 'fila_indisponivel' }
    return { status: 200, resultado: 'enfileirado' }
  } catch { return { status: 503, resultado: 'fila_indisponivel' } }
}

export async function processarFilaTeste(banco: BancoTeste, tokenDeTeste: string, enviar: typeof fetch) {
  let evento: {evento_id:string; order_id:string; referencia:string; tentativa:string} | null = null
  try {
    const reivindicacao = await banco.rpc('mp_teste_reivindicar_evento')
    if (reivindicacao.error || !Array.isArray(reivindicacao.data)) throw new Error('Fila indisponível')
    if (reivindicacao.data.length === 0) return { status: 200, resultado: 'fila_vazia' }
    if (reivindicacao.data.length !== 1) throw new Error('Resposta da fila inválida')
    const item = reivindicacao.data[0]
    if (!item || typeof item.evento_id !== 'string' || typeof item.order_id !== 'string' ||
        typeof item.referencia !== 'string' || typeof item.tentativa !== 'string') throw new Error('Evento inválido')
    evento = item
    const order = await consultarOrderFicticia(item.order_id, item.referencia, tokenDeTeste, enviar)
    const conclusao = await banco.rpc('mp_teste_finalizar_consulta', {
      p_evento_id: item.evento_id, p_tentativa: item.tentativa, p_resultado: order.status,
    })
    if (conclusao.error || conclusao.data !== true) throw new Error('Finalização indisponível')
    return { status: 200, resultado: order.status }
  } catch {
    if (evento) {
      try {
        await banco.rpc('mp_teste_finalizar_evento', {
          p_evento_id: evento.evento_id, p_tentativa: evento.tentativa, p_concluido: false,
        })
      } catch { /* O bloqueio expira e o evento pode ser reivindicado novamente. */ }
    }
    return { status: 503, resultado: 'processamento_indisponivel' }
  }
}
