import {validarTokenLive,verificarVendedorLive} from '../_shared/mercadopago-oauth-producao.ts'
import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
import {consultarMarketplace,type Trabalho} from '../_shared/mercadopago-marketplace-conciliacao-producao.ts'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 const token=req.headers.get('x-marketplace-worker')??''
 if(Deno.env.get('SUPABASE_URL')!==projeto||req.method!=='POST'||! /^[a-f0-9]{64}$/.test(token))return Response.json({erro:'Não autorizado'},{status:401})
 try{
  const db=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const auth=await db.rpc('mp_marketplace_consumir_worker',{p_token:token})
  if(auth.error||auth.data!==true)return Response.json({erro:'Não autorizado'},{status:401})
  const renovacao=await db.rpc('mp_marketplace_claim_renovacao').maybeSingle()
  let renovado=false
  if(!renovacao.error&&renovacao.data){
   const x=renovacao.data
   try{
    const client=Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_ID')??'',secret=Deno.env.get('MP_MARKETPLACE_PROD_CLIENT_SECRET')??''
    if(!/^[1-9][0-9]{1,19}$/.test(client)||!secret||typeof x.refresh_token!=='string'||!x.refresh_token)throw new Error()
    const resp=await fetch('https://api.mercadopago.com/oauth/token',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({client_id:client,client_secret:secret,grant_type:'refresh_token',refresh_token:x.refresh_token,test_token:'false'}),signal:AbortSignal.timeout(7000)})
    if(!resp.ok)throw new Error()
    const t=validarTokenLive(await resp.json(),x.vendedor_id)
    if(!t)throw new Error()
    const pix=await verificarVendedorLive(t)
    if(pix===null)throw new Error()
    const salvo=await db.rpc('mp_marketplace_salvar_renovacao',{p_id:x.formando_id,p_lease:x.lease,p_access:t.access,p_refresh:t.refresh,p_expira:t.expira,p_pix:pix})
    renovado=!salvo.error&&salvo.data===true
   }catch{/* resposta incerta exige nova autorização; não repetir refresh */}
   if(!renovado)await db.rpc('mp_marketplace_falha_renovacao',{p_id:x.formando_id,p_lease:x.lease})
  }
  const r=await db.rpc('mp_marketplace_claim_conciliacao')
  if(r.error||!Array.isArray(r.data))return Response.json({erro:'Fila indisponível'},{status:503})
  let conciliados=0,pendentes=0
  await Promise.all(r.data.map(async(x:Trabalho)=>{
   const resultado=await consultarMarketplace(x,fetch)
   if(resultado.ok){
    const a=await db.rpc('mp_marketplace_conciliacao_salvar',{p_id:x.id,p_lease:x.lease,p_payment:resultado.pagamento,p_status:resultado.status,p_atualizado:resultado.atualizado,p_reembolso:resultado.reembolso,p_qr:resultado.qr,p_expira:resultado.expira})
    if(!a.error&&a.data===true){conciliados++;return}
   }
   await db.rpc('mp_marketplace_conciliacao_falhou',{p_id:x.id,p_lease:x.lease,p_motivo:resultado.ok?'divergencia':resultado.motivo})
   pendentes++
  }))
  return Response.json({conciliados,pendentes,renovado},{headers:{'Cache-Control':'no-store'}})
 }catch{return Response.json({erro:'Fila indisponível'},{status:503})}
})
