type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}
const PROJETO='https://lutsejvjiinjvzgrjtrw.supabase.co'
const CALLBACK=PROJETO+'/functions/v1/mp-split-teste-oauth-conta-ficticia'
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')

export async function iniciarContaFicticiaTeste(req:Request,dep:{projeto:string;clientId:string;segredo:string;banco:Banco}) {
  if(dep.projeto!==PROJETO || !/^[1-9][0-9]{1,19}$/.test(dep.clientId) || dep.segredo.length<32) return {status:503,resultado:'indisponivel'}
  if(req.method!=='POST') return {status:405,resultado:'metodo_invalido'}
  const recebido=req.headers.get('authorization')
  if(!recebido || !recebido.startsWith('Bearer ') || recebido.length>1024) return {status:401,resultado:'nao_autorizado'}
  try {
    const enc=new TextEncoder(),msg=enc.encode('iniciar-oauth-conta-ficticia-teste')
    const esperado=await crypto.subtle.importKey('raw',enc.encode(dep.segredo),{name:'HMAC',hash:'SHA-256'},false,['verify'])
    const fornecido=await crypto.subtle.importKey('raw',enc.encode(recebido.slice(7)),{name:'HMAC',hash:'SHA-256'},false,['sign']).catch(()=>null)
    if(!fornecido || !await crypto.subtle.verify('HMAC',esperado,await crypto.subtle.sign('HMAC',fornecido,msg),msg)) return {status:401,resultado:'nao_autorizado'}
    const body:unknown=await req.json().catch(()=>null)
    if(!body || typeof body!=='object' || !('vendedor_id' in body) || typeof body.vendedor_id!=='string' || !/^[1-9][0-9]{0,14}$/.test(body.vendedor_id)) return {status:400,resultado:'vendedor_invalido'}
    const state=b64(crypto.getRandomValues(new Uint8Array(32))),verificador=b64(crypto.getRandomValues(new Uint8Array(32)))
    const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verificador))))
    const salvo=await dep.banco.rpc('mp_split_teste_guardar_oauth_conta',{p_estado:state,p_verificador:verificador,p_vendedor_id:body.vendedor_id})
    if(salvo.error || salvo.data!==true) return {status:503,resultado:'indisponivel'}
    const url=new URL('https://auth.mercadopago.com.br/authorization')
    url.search=new URLSearchParams({client_id:dep.clientId,response_type:'code',platform_id:'mp',redirect_uri:CALLBACK,state,code_challenge:challenge,code_challenge_method:'S256'}).toString()
    return {status:200,resultado:'autorizacao_preparada',url:url.toString()}
  } catch { return {status:503,resultado:'indisponivel'} }
}
