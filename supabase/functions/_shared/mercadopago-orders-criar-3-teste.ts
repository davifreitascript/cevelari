import { criarOrderFicticia } from './mercadopago-orders-cliente-teste.ts'

type RespostaRpc = {data: unknown; error: unknown}
type BancoTeste = {rpc: (nome:string, args?:Record<string,unknown>) => PromiseLike<RespostaRpc>}

// Uma única referência fictícia por ambiente; a mesma chave é reaproveitada em falhas incertas.
export async function criarTerceiraOrderDeTeste(banco: BancoTeste, tokenDeTeste: string, enviar: typeof fetch) {
  try {
    const reserva = await banco.rpc('mp_teste_reservar_order_3')
    if (reserva.error || !Array.isArray(reserva.data) || reserva.data.length !== 1) throw new Error()
    const tentativa = reserva.data[0]
    if (!tentativa || tentativa.referencia !== 'celevari-teste-orders-3' ||
        typeof tentativa.idempotencia !== 'string' || !(tentativa.order_id === null || typeof tentativa.order_id === 'string')) throw new Error()
    if (tentativa.order_id) return {status:200,resultado:'order_ja_registrada'}
    const order = await criarOrderFicticia(tentativa.referencia,tentativa.idempotencia,tokenDeTeste,enviar)
    const salva = await banco.rpc('mp_teste_salvar_order_3',{p_idempotencia:tentativa.idempotencia,p_order_id:order.id})
    if (salva.error || salva.data !== true) throw new Error()
    return {status:200,resultado:'order_registrada'}
  } catch {
    // Em caso de falha incerta, manter a reserva e reutilizar sua chave.
    return {status:503,resultado:'nao_foi_possivel_confirmar'}
  }
}
