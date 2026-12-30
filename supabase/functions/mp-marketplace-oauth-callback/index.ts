import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co'
const callback=projeto+'/functions/v1/mp-marketplace-oauth-callback'
const responder=(status:number,msg:string)=>new Response(msg,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'"}})
Deno.serve(async req=>{
 if(req.method!=='GET'||Deno.env.get('SUPABASE_URL')!==projeto)return responder(403,'Integração indisponível.')
 try{
  const p=new URL(req.url).searchParams,states=p.getAll('state'),codes=p.getAll('code')
  if(states.length!==1||! /^[A-Za-z0-9_-]{43}$/.test(states[0])||codes.length!==1||! /^[A-Za-z0-9._-]{1,512}$/.test(codes[0])||p.has('error'))return responder(400,'Autorização inválida.')
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(states[0]))),b=>b.toString(16).padStart(2,'0')).join('')
  const id=Deno.env.get('MP_SPLIT_TESTE_CLIENT_ID')??'',secret=Deno.env.get('MP_SPLIT_TESTE_CLIENT_SECRET')??''
  if(!/^[1-9][0-9]{1,19}$/.test(id)||!secret)return responder(503,'Integração indisponível.')
  const banco=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const estado=await banco.rpc('mp_marketplace_consumir_conta',{p_hash:hash}).maybeSingle()
  if(estado.error||!estado.data||! /^[A-Za-z0-9_-]{43}$/.test(estado.data.verificador))return responder(400,'Solicitação expirada ou utilizada.')
  const r=await fetch('https://api.mercadopago.com/oauth/token',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({client_id:id,client_secret:secret,grant_type:'authorization_code',code:codes[0],code_verifier:estado.data.verificador,redirect_uri:callback,test_token:'false'}),signal:AbortSignal.timeout(10000)})
  if(!r.ok)return responder(502,'Não foi possível autorizar.')
  const t=await r.json()
  if(!Number.isSafeInteger(t.user_id)||t.user_id<=0||typeof t.access_token!=='string'||! /^APP_USR-\S+$/.test(t.access_token)||typeof t.refresh_token!=='string'||!t.refresh_token||!Number.isSafeInteger(t.expires_in)||t.expires_in<=0||t.expires_in>366*86400)return responder(502,'Credencial incompatível.')
  const headers={Authorization:'Bearer '+t.access_token,Accept:'application/json'}
  const perfil=await fetch('https://api.mercadolibre.com/users/me',{headers,signal:AbortSignal.timeout(10000)})
  if(!perfil.ok)return responder(502,'Não foi possível verificar a conta.')
  const u=await perfil.json()
  if(u.id!==t.user_id||u.site_id!=='MLB'||!Array.isArray(u.tags)||!u.tags.includes('test_user'))return responder(403,'Somente contas fictícias brasileiras são aceitas nesta etapa.')
  const metodos=await fetch('https://api.mercadopago.com/v1/payment_methods',{headers,signal:AbortSignal.timeout(10000)})
  if(!metodos.ok)return responder(502,'Não foi possível consultar os meios de pagamento.')
  const lista=await metodos.json()
  if(!Array.isArray(lista))return responder(502,'Meios de pagamento incompatíveis.')
  const pix=lista.some(p=>p?.id==='pix'&&p.status==='active'&&p.payment_type_id==='bank_transfer')
  const salvo=await banco.rpc('mp_marketplace_finalizar_conta',{p_hash:hash,p_vendedor:String(t.user_id),p_access:t.access_token,p_refresh:t.refresh_token,p_expira:new Date(Date.now()+t.expires_in*1000).toISOString(),p_pix:pix})
  if(salvo.error||salvo.data!==true)return responder(409,'Não foi possível vincular esta conta ao formando.')
  return responder(200,'Conta fictícia conectada. Volte ao painel da Celevari e atualize a página.')
 }catch{return responder(503,'Não foi possível conectar a conta.')}
})
