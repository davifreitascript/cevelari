import {validarTokenLive,verificarVendedorLive} from '../_shared/mercadopago-oauth-producao.ts'
import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
const callback=projeto+'/functions/v1/mp-marketplace-prod-oauth-callback'
const responder=(status:number,msg:string)=>new Response(msg,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'"}})
Deno.serve(async req=>{
 if(req.method!=='GET'||Deno.env.get('SUPABASE_URL')!==projeto)return responder(403,'Integração indisponível.')
 try{
  const p=new URL(req.url).searchParams,states=p.getAll('state'),codes=p.getAll('code')
  if(states.length!==1||! /^[A-Za-z0-9_-]{43}$/.test(states[0])||codes.length!==1||! /^[A-Za-z0-9._-]{1,512}$/.test(codes[0])||p.has('error'))return responder(400,'Autorização inválida.')
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(states[0]))),b=>b.toString(16).padStart(2,'0')).join('')
  const id=Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_ID')??'',secret=Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_SECRET')??''
  if(!/^[1-9][0-9]{1,19}$/.test(id)||!secret)return responder(503,'Integração indisponível.')
  const banco=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const estado=await banco.rpc('mp_marketplace_consumir_conta',{p_hash:hash}).maybeSingle()
  if(estado.error||!estado.data||! /^[A-Za-z0-9_-]{43}$/.test(estado.data.verificador))return responder(400,'Solicitação expirada ou utilizada.')
  const r=await fetch('https://api.mercadopago.com/oauth/token',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({client_id:id,client_secret:secret,grant_type:'authorization_code',code:codes[0],code_verifier:estado.data.verificador,redirect_uri:callback,test_token:'false'}),signal:AbortSignal.timeout(10000)})
  if(!r.ok)return responder(502,'Não foi possível autorizar.')
  const t=validarTokenLive(await r.json())
  if(!t)return responder(502,'Credencial de produção incompatível.')
  const pix=await verificarVendedorLive(t)
  if(pix===null)return responder(403,'Não foi possível verificar uma conta real brasileira.')
  const salvo=await banco.rpc('mp_marketplace_finalizar_conta',{p_hash:hash,p_vendedor:t.vendedor,p_access:t.access,p_refresh:t.refresh,p_expira:t.expira,p_pix:pix})
  if(salvo.error||salvo.data!==true)return responder(409,'Não foi possível vincular esta conta ao formando.')
  return responder(200,'Conta Mercado Pago conectada. Volte ao painel da Celevari e atualize a página. O recebimento real permanece desativado até a validação.')
 }catch{return responder(503,'Não foi possível conectar a conta.')}
})
