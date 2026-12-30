type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}

// Consulta de diagnóstico: não gera, altera ou confirma pagamentos.
export async function consultarMetodosSplitTeste(req:Request,dep:{projeto:string;banco:Banco;enviar:typeof fetch;tokenApp?:string}) {
  if(dep.projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co') return {status:503,resultado:'indisponivel'}
  if(req.method!=='POST') return {status:405,resultado:'metodo_invalido'}
  const token=req.headers.get('x-diagnostico-teste')
  if(!token || !/^[0-9a-f]{64}$/.test(token)) return {status:401,resultado:'nao_autorizado'}
  try {
    const auth=await dep.banco.rpc('mp_split_teste_consumir_diagnostico',{p_token:token})
    if(auth.error || auth.data!==true) return {status:401,resultado:'nao_autorizado'}
    const reserva=await dep.banco.rpc('mp_split_teste_reservar_pagamento')
    if(reserva.error || !Array.isArray(reserva.data) || reserva.data.length!==1) throw new Error()
    const item=reserva.data[0] as {access_token?:unknown}
    if(!item || typeof item.access_token!=='string' || !/^TEST-\S+$/.test(item.access_token)) throw new Error()
    const r=await dep.enviar('https://api.mercadopago.com/v1/payment_methods',{
      method:'GET',headers:{Authorization:'Bearer '+item.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!r.ok) return {status:502,resultado:'consulta_recusada',http_provedor:r.status}
    const dados:unknown=await r.json()
    if(!Array.isArray(dados)) throw new Error()
    const pix=dados.find((x:unknown)=>x && typeof x==='object' && (x as {id?:unknown}).id==='pix') as {status?:unknown;payment_type_id?:unknown}|undefined
    let appConsultaOk=false, appPixEncontrado=false
    if(dep.tokenApp && !/[\r\n]/.test(dep.tokenApp)) {
      const app=await dep.enviar('https://api.mercadopago.com/v1/payment_methods',{
        method:'GET',headers:{Authorization:'Bearer '+dep.tokenApp,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
      if(app.ok) {
        const metodos:unknown=await app.json()
        if(Array.isArray(metodos)) {appConsultaOk=true;appPixEncontrado=metodos.some((x:unknown)=>x && typeof x==='object' && (x as {id?:unknown}).id==='pix')}
      }
    }
    return {status:200,resultado:'consulta_concluida',total_metodos:dados.length,pix_encontrado:Boolean(pix),pix_ativo:pix?.status==='active',tipo_pix_esperado:pix?.payment_type_id==='bank_transfer',app_consulta_ok:appConsultaOk,app_pix_encontrado:appPixEncontrado}
  } catch { return {status:503,resultado:'consulta_indisponivel'} }
}
