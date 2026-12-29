import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { criarPagamentoSplitTeste } from '../_shared/mercadopago-payments-criar-split-teste.ts'

Deno.serve(async (req:Request) => {
  const projeto=Deno.env.get('SUPABASE_URL') ?? '', key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  const segredo=Deno.env.get('MP_SPLIT_TESTE_INICIAR_SECRET') ?? ''
  if (projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return Response.json({erro:'Indisponível'},{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const resultado=await criarPagamentoSplitTeste(req,{projeto,segredo,banco,enviar:fetch,
    diagnosticar:(etapa)=>console.log('mp_split_teste_pagamento:',etapa)})
  return Response.json({resultado:resultado.resultado},{status:resultado.status,headers:{'Cache-Control':'no-store'}})
})
