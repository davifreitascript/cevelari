import { criarPagamentoPixSplitTeste } from './mercadopago-payments-split-teste.ts'

type Rpc = { data: unknown; error: unknown }
type Banco = { rpc: (nome:string,args?:Record<string,unknown>) => PromiseLike<Rpc> }
type Dependencias = {projeto:string; segredo:string; banco:Banco; enviar:typeof fetch; diagnosticar?:(etapa:string)=>void}

export async function criarPagamentoSplitTeste(req:Request, dep:Dependencias) {
  if (dep.projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || dep.segredo.length < 32) return {status:503,resultado:'indisponivel'}
  if (req.method !== 'POST') return {status:405,resultado:'metodo_invalido'}
  const recebido=req.headers.get('authorization')
  if (!recebido || !recebido.startsWith('Bearer ') || recebido.length > 1024) return {status:401,resultado:'nao_autorizado'}
  try {
    const enc=new TextEncoder(), msg=enc.encode('criar-pagamento-split-teste')
    const esperado=await crypto.subtle.importKey('raw',enc.encode(dep.segredo),{name:'HMAC',hash:'SHA-256'},false,['verify'])
    const fornecido=await crypto.subtle.importKey('raw',enc.encode(recebido.slice(7)),{name:'HMAC',hash:'SHA-256'},false,['sign']).catch(()=>null)
    if (!fornecido || !await crypto.subtle.verify('HMAC',esperado,await crypto.subtle.sign('HMAC',fornecido,msg),msg)) return {status:401,resultado:'nao_autorizado'}
    const reserva=await dep.banco.rpc('mp_split_teste_reservar_pagamento')
    if (reserva.error || !Array.isArray(reserva.data) || reserva.data.length !== 1) throw new Error()
    const item=reserva.data[0] as {vendedor_id?:unknown;idempotencia?:unknown;pagamento_id?:unknown;access_token?:unknown}
    if (!item || typeof item.vendedor_id !== 'string' || !/^[1-9][0-9]{0,14}$/.test(item.vendedor_id) ||
        typeof item.idempotencia !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.idempotencia) ||
        typeof item.access_token !== 'string' || !/^TEST-\S+$/.test(item.access_token)) throw new Error()
    if (typeof item.pagamento_id === 'string' && /^[1-9][0-9]{0,14}$/.test(item.pagamento_id)) return {status:200,resultado:'pagamento_ja_registrado'}
    if (item.pagamento_id !== null) throw new Error()
    const pagamento=criarPagamentoPixSplitTeste(5000,500,'celevari-teste-split-1')
    const resposta=await dep.enviar('https://api.mercadopago.com/v1/payments',{
      method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json',Authorization:'Bearer '+item.access_token,
        'X-Idempotency-Key':item.idempotencia},body:JSON.stringify(pagamento),signal:AbortSignal.timeout(10000),
    })
    if (!resposta.ok) {
      dep.diagnosticar?.(`provedor_http_${resposta.status}`)
      // Registra apenas códigos fixos conhecidos, nunca mensagens ou corpo da resposta.
      const erro:unknown=await resposta.json().catch(()=>null)
      if (erro && typeof erro==='object') {
        const dadosErro=erro as {error?:unknown;message?:unknown;cause?:unknown;code?:unknown}
        const codigo=dadosErro.error
        const codigos=['internal_server_error','internal_error','bad_request','unauthorized','invalid_credentials','idempotency_key_already_used']
        if (typeof codigo==='string' && codigos.includes(codigo)) dep.diagnosticar?.('provedor_codigo_'+codigo)
        else if (typeof codigo==='number' && Number.isSafeInteger(codigo) && codigo>=0 && codigo<=999999) dep.diagnosticar?.('provedor_codigo_numerico_'+codigo)
        else dep.diagnosticar?.('provedor_codigo_nao_identificado_'+(codigo === undefined ? 'ausente' : typeof codigo))
        if(typeof dadosErro.code==='number' && Number.isSafeInteger(dadosErro.code) && dadosErro.code>=0 && dadosErro.code<=999999) dep.diagnosticar?.('provedor_code_numerico_'+dadosErro.code)
        if(typeof dadosErro.message==='string') {
          const texto=dadosErro.message.toLowerCase()
          for(const [padrao,categoria] of [['pix','pix'],['payment method','meio_pagamento'],['marketplace','marketplace'],['permission','permissao'],['token','token'],['internal','interno'],['seller','vendedor']]) {
            if(texto.includes(padrao)) dep.diagnosticar?.('provedor_mensagem_menciona_'+categoria)
          }
        }
        if(Array.isArray(dadosErro.cause)) dep.diagnosticar?.(dadosErro.cause.length ? 'provedor_causa_presente' : 'provedor_causa_vazia')
      } else dep.diagnosticar?.('provedor_sem_json')
      return {status:503,resultado:'criacao_nao_confirmada'}
    }
    const dados:unknown=await resposta.json()
    if (!dados || typeof dados !== 'object') throw new Error()
    const p=dados as Record<string,unknown>
    const id=typeof p.id === 'number' && Number.isSafeInteger(p.id) && p.id > 0 ? String(p.id) : typeof p.id === 'string' ? p.id : ''
    const collector=typeof p.collector_id === 'number' && Number.isSafeInteger(p.collector_id) ? String(p.collector_id) : p.collector_id
    if (!/^[1-9][0-9]{0,14}$/.test(id) || collector !== item.vendedor_id || p.live_mode !== false ||
        p.external_reference !== pagamento.external_reference || p.currency_id !== 'BRL' || p.transaction_amount !== 50 || p.payment_method_id !== 'pix') {
      if (!/^[1-9][0-9]{0,14}$/.test(id)) dep.diagnosticar?.('identificador_incompativel')
      if (collector !== item.vendedor_id) dep.diagnosticar?.('recebedor_incompativel')
      if (p.live_mode !== false) dep.diagnosticar?.(p.live_mode === true ? 'ambiente_producao' : 'ambiente_nao_confirmado')
      if (p.external_reference !== pagamento.external_reference) dep.diagnosticar?.('referencia_incompativel')
      if (p.currency_id !== 'BRL' || p.transaction_amount !== 50 || p.payment_method_id !== 'pix') dep.diagnosticar?.('pagamento_incompativel')
      return {status:503,resultado:'criacao_nao_confirmada'}
    }
    const salvo=await dep.banco.rpc('mp_split_teste_salvar_pagamento',{p_idempotencia:item.idempotencia,p_pagamento_id:id})
    if (salvo.error || salvo.data !== true) throw new Error()
    // Registro da cobrança não confirma pagamento nem repasse da comissão.
    return {status:200,resultado:'pagamento_registrado_split_pendente_validacao'}
  } catch { dep.diagnosticar?.('criacao_indisponivel'); return {status:503,resultado:'criacao_nao_confirmada'} }
}
