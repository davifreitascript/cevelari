import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { iniciarOauthSplitTeste } from '../_shared/mercadopago-oauth-iniciar-split-teste.ts'

Deno.serve(async (req: Request) => {
  const projeto=Deno.env.get('SUPABASE_URL') ?? ''
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const clientId=Deno.env.get('MP_SPLIT_TESTE_CLIENT_ID') ?? ''
  const segredo=Deno.env.get('MP_SPLIT_TESTE_INICIAR_SECRET') ?? ''
  if (projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return Response.json({erro:'Indisponível'},{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const resultado=await iniciarOauthSplitTeste(req,{projeto,clientId,segredo,guardar:async(estado,verificador,vendedor)=>{
    const r=await banco.rpc('mp_split_teste_guardar_oauth',{p_estado:estado,p_verificador:verificador,p_vendedor_id:vendedor})
    return !r.error && r.data === true
  }})
  return Response.json(resultado.status === 200 ? {url:resultado.url} : {erro:'Solicitação indisponível'},
    {status:resultado.status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
})
