import { usuarioFicticioConfirmado } from './mercadopago-oauth-conta-ficticia-teste.ts'
import { criarPagamentoPixSplitTeste } from './mercadopago-payments-split-teste.ts'

type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}

// Apenas metadados de erro conhecidos. Nunca registrar mensagens livres, payload,
// e-mail, CPF, Authorization, QR Code ou corpo bruto retornado pelo provedor.
export async function diagnosticarErroPixTeste(r:Response) {
  const conhecidos=['internal_error','internal_server_error','bad_request','invalid_request','invalid_token','unauthorized','forbidden','not_found','conflict','too_many_requests','service_unavailable','gateway_timeout','invalid_payment_method','invalid_payer','invalid_users','invalid_user','invalid_credentials']
  let erro='nao_identificado', causas:number[]=[]
  try {
    const corpo=await r.text()
    if(corpo.length<=32768) {
      const d=JSON.parse(corpo)
      if(d && typeof d==='object') {
        if(typeof d.error==='string' && conhecidos.includes(d.error)) erro=d.error
        if(Array.isArray(d.cause)) causas=d.cause.slice(0,10).flatMap((c:unknown)=>{
          const codigo=c && typeof c==='object' ? (c as {code?:unknown}).code : undefined
          const numero=typeof codigo==='string' && /^\d{1,5}$/.test(codigo) ? Number(codigo) : codigo
          return typeof numero==='number' && Number.isInteger(numero) && numero>=0 && numero<=99999 ? [numero] : []
        })
      }
    }
  } catch { /* Um corpo inválido não altera o resultado incerto. */ }
  const requestId=r.headers.get('x-request-id')??''
  return {http_provedor:r.status,erro_provedor:erro,causas_provedor:causas,
    ...( /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId) ? {request_id:requestId} : {} )}
}

// Controle sem comissão. A identificação do vendedor é verificada a cada chamada,
// imediatamente antes do POST; respostas ambíguas sempre interrompem o fluxo.
export async function criarPixContaFicticiaTeste(req:Request,dep:{projeto:string;banco:Banco;enviar:typeof fetch;compradorEmail:string}) {
  if(dep.projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co' || !/^[a-z0-9._%+-]{1,64}@testuser\.com$/i.test(dep.compradorEmail)) return {status:503,resultado:'configuracao_indisponivel'}
  if(req.method!=='POST') return {status:405,resultado:'metodo_invalido'}
  const nonce=req.headers.get('x-diagnostico-teste')
  if(!nonce || !/^[0-9a-f]{64}$/.test(nonce)) return {status:401,resultado:'nao_autorizado'}
  try {
    const auth=await dep.banco.rpc('mp_split_teste_consumir_diagnostico',{p_token:nonce})
    if(auth.error || auth.data!==true) return {status:401,resultado:'nao_autorizado'}
    const reserva=await dep.banco.rpc('mp_split_teste_reservar_pagamento_ficticio',{p_email:dep.compradorEmail})
    if(reserva.error || !Array.isArray(reserva.data) || reserva.data.length!==1) throw new Error()
    const item=reserva.data[0] as {vendedor_id?:unknown;comprador_email?:unknown;idempotencia?:unknown;pagamento_id?:unknown;access_token?:unknown}
    if(!item || typeof item.vendedor_id!=='string' || !/^[1-9][0-9]{0,14}$/.test(item.vendedor_id) ||
      typeof item.comprador_email!=='string' || item.comprador_email!==dep.compradorEmail.toLowerCase() ||
      typeof item.idempotencia!=='string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.idempotencia) ||
      typeof item.access_token!=='string' || !/^APP_USR-\S+$/.test(item.access_token)) throw new Error()
    if(typeof item.pagamento_id==='string' && /^[1-9][0-9]{0,14}$/.test(item.pagamento_id)) return {status:200,resultado:'controle_ja_registrado'}
    if(item.pagamento_id!==null) throw new Error()
    const perfil=await dep.enviar('https://api.mercadolibre.com/users/me',{
      method:'GET',headers:{Authorization:'Bearer '+item.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!perfil.ok || !usuarioFicticioConfirmado(await perfil.json(),item.vendedor_id)) return {status:403,resultado:'conta_de_teste_nao_confirmada'}
    const metodos=await dep.enviar('https://api.mercadopago.com/v1/payment_methods',{
      method:'GET',headers:{Authorization:'Bearer '+item.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!metodos.ok) return {status:502,resultado:'consulta_metodos_indisponivel',...await diagnosticarErroPixTeste(metodos)}
    const lista:unknown=await metodos.json()
    if(!Array.isArray(lista)) throw new Error()
    if(!lista.some(p=>p && typeof p==='object' && p.id==='pix' && p.status==='active' && p.payment_type_id==='bank_transfer')) return {status:409,resultado:'pix_indisponivel_para_vendedor'}
    const original=criarPagamentoPixSplitTeste(5000,500,'celevari-teste-conta-ficticia-1')
    const payload={...Object.fromEntries(Object.entries(original).filter(([chave])=>chave!=='application_fee')),
      payer:{email:item.comprador_email,first_name:'Test',last_name:'User',identification:{type:'CPF',number:'19119119100'}}}
    const r=await dep.enviar('https://api.mercadopago.com/v1/payments',{
      method:'POST',headers:{Authorization:'Bearer '+item.access_token,'Content-Type':'application/json',Accept:'application/json','X-Idempotency-Key':item.idempotencia},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)})
    if(!r.ok) {
      const diagnostico=await diagnosticarErroPixTeste(r)
      console.warn('mp_split_teste_controle_recusado',JSON.stringify(diagnostico))
      return {status:502,resultado:'controle_nao_confirmado',...diagnostico}
    }
    const dados:unknown=await r.json()
    if(!dados || typeof dados!=='object') throw new Error()
    const p=dados as Record<string,unknown>
    const id=typeof p.id==='number' && Number.isSafeInteger(p.id) && p.id>0 ? String(p.id) : typeof p.id==='string' ? p.id : ''
    const recebedor=typeof p.collector_id==='number' && Number.isSafeInteger(p.collector_id) ? String(p.collector_id) : p.collector_id
    if(!/^[1-9][0-9]{0,14}$/.test(id) || recebedor!==item.vendedor_id || p.live_mode!==false ||
      p.external_reference!=='celevari-teste-conta-ficticia-1' || p.currency_id!=='BRL' || p.transaction_amount!==50 || p.payment_method_id!=='pix') return {status:503,resultado:'resposta_nao_confirmada'}
    const salvo=await dep.banco.rpc('mp_split_teste_salvar_pagamento_ficticio',{p_idempotencia:item.idempotencia,p_pagamento_id:id})
    if(salvo.error || salvo.data!==true) throw new Error()
    return {status:200,resultado:'controle_registrado'}
  } catch { return {status:503,resultado:'controle_nao_confirmado'} }
}
