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
  return Response.json({conciliados,pendentes},{headers:{'Cache-Control':'no-store'}})
 }catch{return Response.json({erro:'Fila indisponível'},{status:503})}
})
