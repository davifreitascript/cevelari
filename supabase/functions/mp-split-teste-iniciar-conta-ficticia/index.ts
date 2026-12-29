import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { iniciarContaFicticiaTeste } from '../_shared/mercadopago-oauth-iniciar-conta-ficticia-teste.ts'

Deno.serve(async(req:Request)=>{
  const projeto=Deno.env.get('SUPABASE_URL') ?? '',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if(projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return Response.json({resultado:'indisponivel'},{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const resultado=await iniciarContaFicticiaTeste(req,{projeto,banco,clientId:Deno.env.get('MP_SPLIT_TESTE_CLIENT_ID') ?? '',segredo:Deno.env.get('MP_SPLIT_TESTE_INICIAR_SECRET') ?? ''})
  return Response.json(resultado,{status:resultado.status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
})
