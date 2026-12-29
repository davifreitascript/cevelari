import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { processarFilaTeste } from '../_shared/mercadopago-orders-fila-teste.ts'
import { projetoDeTeste, autorizarProcessador } from '../_shared/mercadopago-orders-seguranca-teste.ts'

Deno.serve(async (req: Request) => {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const chave = Deno.env.get('MP_ORDERS_TESTE_WORKER_SECRET')
  const chaveCron = Deno.env.get('MP_ORDERS_TESTE_CRON_SECRET')
  const token = Deno.env.get('MP_ORDERS_TESTE_ACCESS_TOKEN')
  if (!projetoDeTeste(url) || !serviceKey || !chave || chave.length < 32 || !token) return Response.json({erro:'Indisponível'}, {status:503})
  if (req.method !== 'POST') return Response.json({erro:'Método inválido'}, {status:405})
  const manual = await autorizarProcessador(req.headers.get('authorization'), chave)
  const agendado = await autorizarProcessador(req.headers.get('authorization'), chaveCron)
  if (!manual && !agendado) return Response.json({erro:'Não autorizado'}, {status:401})
  try {
    const banco = createClient(url!, serviceKey, {auth:{persistSession:false,autoRefreshToken:false}})
    const enviar: typeof fetch = (input, init) => fetch(input, {...init, signal:AbortSignal.timeout(10000)})
    const resultado = await processarFilaTeste(banco, token, enviar)
    return Response.json({resultado:resultado.resultado},{status:resultado.status})
  } catch { return Response.json({erro:'Processador indisponível'}, {status:503}) }
})
