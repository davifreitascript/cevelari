import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
const callback=projeto+'/functions/v1/mp-marketplace-prod-oauth-callback'
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const enc=new TextEncoder()
Deno.serve(async req=>{
 const origem=req.headers.get('origin')??''
 const headers={'Access-Control-Allow-Origin':origem,'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
 const responder=(status:number,body:unknown)=>Response.json(body,{status,headers})
 // Produção: somente autorização; checkout não habilitado.
 if(!['https://celevari.com.br','https://www.celevari.com.br'].includes(origem)) return Response.json({erro:'Origem inválida'},{status:403})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 if(req.method!=='POST')return responder(405,{erro:'Método inválido'})
 if(Deno.env.get('SUPABASE_URL')!==projeto)return responder(503,{erro:'Integração em preparação'})
 const authorization=req.headers.get('authorization')??''
 if(!authorization.startsWith('Bearer '))return responder(401,{erro:'Sessão necessária'})
 const banco=createClient(projeto,Deno.env.get('SUPABASE_ANON_KEY')??'',{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}})
 try{
  const {data:user,error:authError}=await banco.auth.getUser()
  if(authError||!user.user)return responder(401,{erro:'Sessão inválida'})
  const b=await req.json()
  if(b?.acao==='status'){
   const r=await banco.rpc('mp_marketplace_status')
   const a=await banco.rpc('mp_marketplace_aceite_status')
   if(r.error||a.error)return responder(403,{erro:'Acesso indisponível'})
   return responder(200,{...r.data,aceite_marketplace:a.data===true,ambiente:'producao',onboarding_disponivel:r.data?.onboarding_disponivel===true&&Boolean(Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_SECRET'))&&/^[1-9][0-9]{1,19}$/.test(Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_ID')??''),checkout_disponivel:false})
  }
  if(b?.acao==='aceitar'){
   const r=await banco.rpc('mp_marketplace_aceitar',{p_termos:b.termos_versao,p_privacidade:b.privacidade_versao,p_aceite:b.aceite_legal})
   return r.error||r.data!==true?responder(403,{erro:'Aceite não registrado'}):responder(200,{sucesso:true})
  }
  if(b?.acao==='desconectar'){
   const r=await banco.rpc('mp_marketplace_desconectar')
   return r.error||r.data!==true?responder(403,{erro:'Não foi possível desconectar'}):responder(200,{sucesso:true})
  }
  if(b?.acao!=='conectar')return responder(400,{erro:'Ação inválida'})
  const clientId=Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_ID')??''
  if(!/^[1-9][0-9]{1,19}$/.test(clientId)||!Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_SECRET'))return responder(503,{erro:'Integração em preparação'})
  const state=b64(crypto.getRandomValues(new Uint8Array(32))),verificador=b64(crypto.getRandomValues(new Uint8Array(32)))
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(state))),b=>b.toString(16).padStart(2,'0')).join('')
  const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verificador))))
  const r=await banco.rpc('mp_marketplace_iniciar_conta',{p_hash:hash,p_verificador:verificador})
  if(r.error||r.data!==true)return responder(403,{erro:'Não foi possível iniciar a autorização'})
  const url=new URL('https://auth.mercadopago.com.br/authorization')
  url.search=new URLSearchParams({client_id:clientId,response_type:'code',platform_id:'mp',redirect_uri:callback,state,code_challenge:challenge,code_challenge_method:'S256'}).toString()
  return responder(200,{url:url.toString()})
 }catch{return responder(503,{erro:'Integração indisponível'})}
})
