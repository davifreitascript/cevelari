import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { receberWebhookNaFila, processarFilaTeste } from '../_shared/mercadopago-orders-fila-teste.ts'
import { receberEProcessarTeste } from '../_shared/mercadopago-orders-automatico-teste.ts'
import { criarVerificadorAssinaturaTeste } from '../_shared/mercadopago-orders-assinatura-teste.ts'
import { projetoDeTeste, assinaturaDentroDoPrazo } from '../_shared/mercadopago-orders-seguranca-teste.ts'

Deno.serve(async (req: Request) => {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const segredo = Deno.env.get('MP_ORDERS_TESTE_WEBHOOK_SECRET')
  const token = Deno.env.get('MP_ORDERS_TESTE_ACCESS_TOKEN')
  if (!projetoDeTeste(url) || !serviceKey || !segredo || segredo.length < 16 || !token) return Response.json({erro:'Indisponível'}, {status:503})
  if (req.method !== 'POST') return Response.json({erro:'Método inválido'}, {status:405})
  const reader = req.body?.getReader()
  if (!reader) return Response.json({erro:'Corpo ausente'}, {status:400})
  const partes: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const item = await reader.read()
      if (item.done) break
      total += item.value.byteLength
      if (total > 32768) { await reader.cancel(); return Response.json({erro:'Corpo excede o limite'}, {status:413}) }
      partes.push(item.value)
    }
    const corpo = new Uint8Array(total)
    let offset = 0
    for (const parte of partes) { corpo.set(parte, offset); offset += parte.length }
    const copia = new Request(req.url, {method:'POST', headers:req.headers, body:corpo})
    const banco = createClient(url!, serviceKey, {auth:{persistSession:false,autoRefreshToken:false}})
    const verificar = criarVerificadorAssinaturaTeste(segredo)
    const verificarMinuscula = criarVerificadorAssinaturaTeste(segredo, true)
    const enviar: typeof fetch = (input, init) => fetch(input,{...init,signal:AbortSignal.timeout(10000)})
    const resultado = await receberEProcessarTeste(
      () => receberWebhookNaFila(copia, banco, async (assinatura,requestId,id) => {
        if (!assinaturaDentroDoPrazo(assinatura)) return false
        return await verificar(assinatura,requestId,id) || await verificarMinuscula(assinatura,requestId,id)
      }),
      () => processarFilaTeste(banco,token,enviar),
    )
    return Response.json({resultado:resultado.resultado},{status:resultado.status})
  } catch { return Response.json({erro:'Notificação indisponível'}, {status:503}) }
})
