// Preparação de laboratório. Credenciais APP_USR só podem ser guardadas após
// confirmação independente de que pertencem a um usuário fictício brasileiro.
const PROJETO='https://lutsejvjiinjvzgrjtrw.supabase.co'
const CALLBACK=PROJETO+'/functions/v1/mp-split-teste-oauth-conta-ficticia'
type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}
type Dependencias={projeto:string;clientId:string;clientSecret:string;banco:Banco;enviar:typeof fetch;agora:()=>number}

export function usuarioFicticioConfirmado(user:unknown,vendedorId:string) {
  if(!user || typeof user!=='object' || !/^[1-9][0-9]{0,14}$/.test(vendedorId)) return false
  const u=user as {id?:unknown;site_id?:unknown;tags?:unknown}
  const id=typeof u.id==='number' && Number.isSafeInteger(u.id)?String(u.id):typeof u.id==='string'?u.id:''
  return id===vendedorId && u.site_id==='MLB' && Array.isArray(u.tags) && u.tags.includes('test_user')
}

export async function callbackContaFicticiaTeste(req:Request,dep:Dependencias) {
  if(dep.projeto!==PROJETO || !/^[1-9][0-9]{1,19}$/.test(dep.clientId) || !dep.clientSecret) return {status:503,resultado:'indisponivel'}
  if(req.method!=='GET') return {status:405,resultado:'metodo_invalido'}
  const p=new URL(req.url).searchParams, estados=p.getAll('state'), codigos=p.getAll('code')
  if(estados.length!==1 || !/^[A-Za-z0-9_-]{43}$/.test(estados[0]) || codigos.length!==1 || !/^[A-Za-z0-9._-]{1,512}$/.test(codigos[0]) || p.has('error')) return {status:400,resultado:'retorno_invalido'}
  try {
    const estado=await dep.banco.rpc('mp_split_teste_consumir_oauth_conta',{p_estado:estados[0]})
    if(estado.error || !Array.isArray(estado.data) || estado.data.length!==1) return {status:400,resultado:'tentativa_indisponivel'}
    const tentativa=estado.data[0] as {verificador?:unknown;vendedor_id?:unknown}
    if(!tentativa || typeof tentativa.verificador!=='string' || !/^[A-Za-z0-9_-]{43}$/.test(tentativa.verificador) ||
      typeof tentativa.vendedor_id!=='string' || !/^[1-9][0-9]{0,14}$/.test(tentativa.vendedor_id)) return {status:400,resultado:'tentativa_invalida'}
    const resp=await dep.enviar('https://api.mercadopago.com/oauth/token',{
      method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({client_id:dep.clientId,client_secret:dep.clientSecret,grant_type:'authorization_code',
        code:codigos[0],code_verifier:tentativa.verificador,redirect_uri:CALLBACK,test_token:'false'}),signal:AbortSignal.timeout(10000)})
    if(!resp.ok) return {status:502,resultado:'autorizacao_recusada'}
    const dados:unknown=await resp.json()
    if(!dados || typeof dados!=='object') return {status:503,resultado:'credencial_invalida'}
    const t=dados as {user_id?:unknown;access_token?:unknown;refresh_token?:unknown;expires_in?:unknown}
    if(typeof t.user_id!=='number' || !Number.isSafeInteger(t.user_id) || String(t.user_id)!==tentativa.vendedor_id ||
      typeof t.access_token!=='string' || !/^APP_USR-\S+$/.test(t.access_token) ||
      typeof t.refresh_token!=='string' || !t.refresh_token || typeof t.expires_in!=='number' || !Number.isSafeInteger(t.expires_in) || t.expires_in<=0 || t.expires_in>366*86400) return {status:503,resultado:'credencial_invalida'}
    const perfil=await dep.enviar('https://api.mercadolibre.com/users/me',{
      method:'GET',headers:{Authorization:'Bearer '+t.access_token,Accept:'application/json'},signal:AbortSignal.timeout(10000)})
    if(!perfil.ok || !usuarioFicticioConfirmado(await perfil.json(),tentativa.vendedor_id)) return {status:403,resultado:'conta_de_teste_nao_confirmada'}
    const expira=new Date(dep.agora()+t.expires_in*1000).toISOString()
    const salvo=await dep.banco.rpc('mp_split_teste_salvar_conta_ficticia',{
      p_vendedor_id:tentativa.vendedor_id,p_access_token:t.access_token,p_refresh_token:t.refresh_token,p_expira_em:expira})
    if(salvo.error || salvo.data!==true) return {status:503,resultado:'cofre_indisponivel'}
    return {status:200,resultado:'conta_ficticia_verificada'}
  } catch { return {status:503,resultado:'conexao_indisponivel'} }
}
