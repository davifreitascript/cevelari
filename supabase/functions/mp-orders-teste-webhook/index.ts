import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { receberWebhookNaFila } from '../_shared/mercadopago-orders-fila-teste.ts'
import { criarVerificadorAssinaturaTeste } from '../_shared/mercadopago-orders-assinatura-teste.ts'
import { projetoDeTeste, assinaturaDentroDoPrazo } from '../_shared/mercadopago-orders-seguranca-teste.ts'

Deno.serve(async (req: Request) => {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const segredo = Deno.env.get('MP_ORDERS_TESTE_WEBHOOK_SECRET')
  if (!projetoDeTeste(url) || !serviceKey || !segredo || segredo.length < 16) return Response.json({erro:'Indisponível'}, {status:503})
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
    const resultado = await receberWebhookNaFila(copia, banco, async (assinatura,requestId,id) => {
      const noPrazo = assinaturaDentroDoPrazo(assinatura)
      const original = await verificar(assinatura,requestId,id)
      if (!noPrazo || !original) {
        const minuscula = await verificarMinuscula(assinatura,requestId,id)
        console.info('Diagnóstico do webhook de teste', {noPrazo, original, minuscula})
      }
      return noPrazo && original
    })
    return Response.json({resultado:resultado.resultado},{status:resultado.status})
  } catch { return Response.json({erro:'Notificação indisponível'}, {status:503}) }
})
