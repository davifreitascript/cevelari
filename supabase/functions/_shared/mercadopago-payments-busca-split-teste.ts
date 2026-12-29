type Rpc = {data:unknown;error:unknown}
type Banco = {rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}
type Dependencias = {projeto:string;banco:Banco;enviar:typeof fetch}

// Busca de diagnóstico: não cria, altera ou confirma pagamentos.
export async function buscarPagamentoSplitTeste(req:Request, dep:Dependencias) {
  if (dep.projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co') return {status:503,resultado:'indisponivel'}
  if (req.method !== 'POST') return {status:405,resultado:'metodo_invalido'}
  const token=req.headers.get('x-diagnostico-teste')
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return {status:401,resultado:'nao_autorizado'}
  try {
    const auth=await dep.banco.rpc('mp_split_teste_consumir_diagnostico',{p_token:token})
    if (auth.error || auth.data !== true) return {status:401,resultado:'nao_autorizado'}
    const reserva=await dep.banco.rpc('mp_split_teste_reservar_pagamento')
    if (reserva.error || !Array.isArray(reserva.data) || reserva.data.length !== 1) throw new Error()
    const item=reserva.data[0] as {access_token?:unknown;vendedor_id?:unknown}
    if (!item || typeof item.access_token !== 'string' || !/^TEST-\S+$/.test(item.access_token) ||
        typeof item.vendedor_id !== 'string' || !/^[1-9][0-9]{0,14}$/.test(item.vendedor_id)) throw new Error()
    const url=new URL('https://api.mercadopago.com/v1/payments/search')
    url.searchParams.set('external_reference','celevari-teste-split-1')
    url.searchParams.set('limit','10')
    const resposta=await dep.enviar(url,{method:'GET',headers:{Authorization:'Bearer '+item.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if (!resposta.ok) return {status:502,resultado:'consulta_recusada',http_provedor:resposta.status}
    const dados:unknown=await resposta.json()
    if (!dados || typeof dados !== 'object') throw new Error()
    const d=dados as {results?:unknown;paging?:{total?:unknown}}
    if (!Array.isArray(d.results) || typeof d.paging?.total !== 'number' || !Number.isSafeInteger(d.paging.total) || d.paging.total < 0 || d.results.length > d.paging.total) throw new Error()
    if (d.paging.total === 0 && d.results.length === 0) return {status:200,resultado:'nenhum_encontrado_na_busca',total:0}
    const conferidos=d.results.filter((p:unknown)=>{
      if (!p || typeof p !== 'object') return false
      const x=p as Record<string,unknown>
      return x.external_reference === 'celevari-teste-split-1' && String(x.collector_id) === item.vendedor_id && x.live_mode === false && x.transaction_amount === 50 && x.payment_method_id === 'pix'
    }).length
    return {status:200,resultado:'resultados_encontrados',total:d.paging.total,conferidos}
  } catch { return {status:503,resultado:'consulta_indisponivel'} }
}
