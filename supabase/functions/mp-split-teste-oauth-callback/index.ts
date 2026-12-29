import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { processarCallbackSplitTeste } from '../_shared/mercadopago-oauth-callback-split-teste.ts'

Deno.serve(async (req: Request) => {
  const projeto=Deno.env.get('SUPABASE_URL') ?? ''
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const clientId=Deno.env.get('MP_SPLIT_TESTE_CLIENT_ID') ?? ''
  const clientSecret=Deno.env.get('MP_SPLIT_TESTE_CLIENT_SECRET') ?? ''
  if (projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return new Response('Indisponível',{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const status=await processarCallbackSplitTeste(req,{projeto,clientId,clientSecret,agora:()=>Date.now(),enviar:fetch,
    diagnosticar:(etapa)=>console.log('mp_split_teste_oauth:',etapa),
    consumir:async(estado)=>{
      const r=await banco.rpc('mp_split_teste_consumir_oauth',{p_estado:estado})
      if (r.error || !Array.isArray(r.data) || r.data.length !== 1) return null
      return r.data[0]
    },
    salvar:async(vendedor,access,refresh,expira)=>{
      const r=await banco.rpc('mp_split_teste_salvar_conexao',{p_vendedor_id:vendedor,p_access_token:access,p_refresh_token:refresh,p_expira_em:expira})
      return !r.error && r.data === true
    },
  })
  return new Response(status === 200 ? 'Conta de teste conectada. Você já pode fechar esta página.' : 'Não foi possível conectar a conta de teste.',
    {status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'"}})
})
