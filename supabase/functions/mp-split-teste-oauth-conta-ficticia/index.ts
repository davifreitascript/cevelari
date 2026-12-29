import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { callbackContaFicticiaTeste } from '../_shared/mercadopago-oauth-conta-ficticia-teste.ts'

Deno.serve(async(req:Request)=>{
  const projeto=Deno.env.get('SUPABASE_URL') ?? '',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if(projeto!=='https://lutsejvjiinjvzgrjtrw.supabase.co' || !key) return new Response('Indisponível',{status:503})
  const banco=createClient(projeto,key,{auth:{persistSession:false,autoRefreshToken:false}})
  const resultado=await callbackContaFicticiaTeste(req,{projeto,banco,clientId:Deno.env.get('MP_SPLIT_TESTE_CLIENT_ID') ?? '',
    clientSecret:Deno.env.get('MP_SPLIT_TESTE_CLIENT_SECRET') ?? '',enviar:fetch,agora:()=>Date.now()})
  return new Response(resultado.status===200?'Conta fictícia verificada. Você já pode fechar esta página.':'Não foi possível verificar a conta fictícia.',
    {status:resultado.status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'"}})
})
