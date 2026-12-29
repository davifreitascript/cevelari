import { consultarOrderFicticia } from './mercadopago-orders-cliente-teste.ts'

// Fluxo experimental sem endpoint e sem efeitos sobre contribuições.
// O verificador deve ser o SDK oficial, configurado apenas no ambiente de teste.
export async function processarNotificacaoOrderTeste(
  requisicao: Request,
  dependencias: {
    verificar: (assinatura: string, requisicaoId: string, orderId: string) => Promise<boolean>
    buscarReferencia: (orderId: string) => Promise<string | null>
    tokenDeTeste: string
    enviar: typeof fetch
  },
) {
  if (requisicao.method !== 'POST') return { status: 405, resultado: 'metodo_invalido' }
  const url = new URL(requisicao.url)
  const ids = url.searchParams.getAll('data.id')
  const assinatura = requisicao.headers.get('x-signature')
  const requestId = requisicao.headers.get('x-request-id')
  if (ids.length !== 1 || !/^ORD[A-Za-z0-9_-]{1,100}$/.test(ids[0]) || !assinatura || !requestId) {
    return { status: 400, resultado: 'notificacao_invalida' }
  }
  let verificada = false
  try { verificada = await dependencias.verificar(assinatura, requestId, ids[0]) } catch { /* falha fechada */ }
  if (!verificada) return { status: 401, resultado: 'assinatura_invalida' }
  const corpo: unknown = await requisicao.json().catch(() => null)
  if (!corpo || typeof corpo !== 'object') return { status: 400, resultado: 'notificacao_invalida' }
  const evento = corpo as { type?: unknown; live_mode?: unknown; data?: { id?: unknown } }
  if (evento.type !== 'order' || evento.live_mode !== false || evento.data?.id !== ids[0]) {
    return { status: 400, resultado: 'notificacao_invalida' }
  }
  try {
    // A referência vem do armazenamento confiável, nunca da notificação.
    const referencia = await dependencias.buscarReferencia(ids[0])
    if (!referencia) return { status: 503, resultado: 'order_nao_localizada' }
    const order = await consultarOrderFicticia(ids[0], referencia, dependencias.tokenDeTeste, dependencias.enviar)
    return { status: 200, resultado: order.status }
  } catch {
    return { status: 503, resultado: 'consulta_indisponivel' }
  }
}
