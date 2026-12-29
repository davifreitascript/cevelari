type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}

// Diagnóstico somente de leitura: retorna flags, nunca dados pessoais ou credenciais.
export async function verificarVendedorTeste(req:Request,dep:{projeto:string;banco:Banco;enviar:typeof fetch}) {
  if(dep.projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co') return {status:503,resultado:'indisponivel'}
  if(req.method!=='POST') return {status:405,resultado:'metodo_invalido'}
  const token=req.headers.get('x-diagnostico-teste')
  if(!token || !/^[0-9a-f]{64}$/.test(token)) return {status:401,resultado:'nao_autorizado'}
  try {
    const auth=await dep.banco.rpc('mp_split_teste_consumir_diagnostico',{p_token:token})
    if(auth.error || auth.data!==true) return {status:401,resultado:'nao_autorizado'}
    const reserva=await dep.banco.rpc('mp_split_teste_reservar_pagamento')
    if(reserva.error || !Array.isArray(reserva.data) || reserva.data.length!==1) throw new Error()
    const item=reserva.data[0] as {access_token?:unknown;vendedor_id?:unknown}
    if(!item || typeof item.access_token!=='string' || !/^TEST-\S+$/.test(item.access_token) ||
       typeof item.vendedor_id!=='string' || !/^[1-9][0-9]{0,14}$/.test(item.vendedor_id)) throw new Error()
    const r=await dep.enviar('https://api.mercadolibre.com/users/me',{
      method:'GET',headers:{Authorization:'Bearer '+item.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!r.ok) return {status:502,resultado:'consulta_recusada',http_provedor:r.status}
    const dados:unknown=await r.json()
    if(!dados || typeof dados!=='object') throw new Error()
    const user=dados as {id?:unknown;tags?:unknown;site_id?:unknown}
    const id=typeof user.id==='number' && Number.isSafeInteger(user.id)?String(user.id):typeof user.id==='string'?user.id:''
    return {status:200,resultado:'consulta_concluida',vendedor_corresponde:id===item.vendedor_id,
      marcado_teste:Array.isArray(user.tags) && user.tags.includes('test_user'),pais_brasil:user.site_id==='MLB'}
  } catch { return {status:503,resultado:'consulta_indisponivel'} }
}
