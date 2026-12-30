import {createClient} from 'npm:@supabase/supabase-js@2.120.0'
import {validarWebhookMarketplace} from '../_shared/mercadopago-marketplace-conciliacao-producao.ts'
const projeto='https://gspxzzwlpbubbzhxhfpi.supabase.co'
Deno.serve(async req=>{
 if(Deno.env.get('SUPABASE_URL')!==projeto)return Response.json({erro:'Indisponível'},{status:503})
 try{
  const segredo=Deno.env.get('MP_MARKETPLACE_PROD_WEBHOOK_SECRET')??''
  if(!segredo)return Response.json({erro:'Webhook indisponível'},{status:503})
  const pagamento=await validarWebhookMarketplace(req,segredo)
  if(!pagamento)return Response.json({erro:'Notificação inválida'},{status:401})
  const db=createClient(projeto,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'',{auth:{persistSession:false,autoRefreshToken:false}})
  const r=await db.rpc('mp_marketplace_enfileirar',{p_pagamento:pagamento})
  if(r.error||r.data!==true)return Response.json({erro:'Fila indisponível'},{status:503})
  return Response.json({recebido:true},{headers:{'Cache-Control':'no-store'}})
 }catch{return Response.json({erro:'Fila indisponível'},{status:503})}
})
