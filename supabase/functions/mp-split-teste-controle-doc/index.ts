import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { criarPixControleDocTeste } from '../_shared/mercadopago-pix-controle-doc-teste.ts'

Deno.serve(async(req:Request)=>{
  const projeto=Deno.env.get('SUPABASE_URL') ?? '',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if(projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return Response.json({resultado:'indisponivel'},{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const resultado=await criarPixControleDocTeste(req,{projeto,banco,enviar:fetch})
  return Response.json(resultado,{status:resultado.status,headers:{'Cache-Control':'no-store'}})
})
