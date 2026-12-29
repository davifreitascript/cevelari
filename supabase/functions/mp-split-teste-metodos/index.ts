import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { consultarMetodosSplitTeste } from '../_shared/mercadopago-metodos-split-teste.ts'

Deno.serve(async(req:Request)=>{
  const projeto=Deno.env.get('SUPABASE_URL') ?? '',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if(projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return Response.json({resultado:'indisponivel'},{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const tokenApp=Deno.env.get('MP_ORDERS_TESTE_ACCESS_TOKEN')
  const resultado=await consultarMetodosSplitTeste(req,{projeto,banco,enviar:fetch,tokenApp})
  return Response.json(resultado,{status:resultado.status,headers:{'Cache-Control':'no-store'}})
})
