import type { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { LIMITE_COMPROVANTE, mimeComprovante, tamanhoDeclarado, conteudoComprovante, caminhoComprovante } from '../_shared/comprovante-pix.ts'

const origens = new Set(['https://celevari.com.br','https://celevari.vercel.app'])
const hex = /^[a-f0-9]{64}$/
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
async function hash(b: Uint8Array<ArrayBuffer>) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2,'0')).join('')
}
export async function receberComprovante(req: Request, criarAdmin: () => ReturnType<typeof createClient>) {
  const origem = req.headers.get('origin') ?? ''
  const headers = {
    ...(origens.has(origem) ? {'Access-Control-Allow-Origin':origem} : {}),
    'Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type,x-contribuicao-id,x-recuperacao-token',
    'Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store','Vary':'Origin',
  }
  const reply = (status:number, body:unknown) => Response.json(body,{status,headers})
  if (!origens.has(origem)) return reply(403,{erro:'Origem inválida'})
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if (req.method !== 'POST') return reply(405,{erro:'Método inválido'})
  const id = req.headers.get('x-contribuicao-id') ?? '', token = req.headers.get('x-recuperacao-token') ?? ''
  if (!uuid.test(id) || !hex.test(token)) return reply(400,{erro:'Solicitação inválida'})
  const mime = req.headers.get('content-type') ?? ''
  if (!mimeComprovante(mime)) return reply(415,{erro:'Formato inválido'})
  const tamanho = tamanhoDeclarado(req.headers.get('content-length'))
  if (tamanho !== 200) return reply(tamanho,{erro:'Tamanho inválido; limite de 5 MB.'})
  try {
    const admin = criarAdmin()
    const h = await hash(new TextEncoder().encode(token))
    const {data:reserva,error} = await admin.rpc('reservar_envio_comprovante_pix',{p_id:id,p_token_hash:h})
    if (error) return reply(503,{erro:'Serviço temporariamente indisponível'})
    if (reserva === 'limite') return reply(429,{erro:'Limite temporário atingido'})
    if (reserva === 'registrado') return reply(200,{sucesso:true,status:'pendente'})
    if (reserva !== 'ok') return reply(404,{erro:'Contribuição indisponível'})
    const leitor = req.body?.getReader()
    if (!leitor) return reply(400,{erro:'Arquivo ausente'})
    const partes: Uint8Array[] = []
    let total = 0
    try {
      while (true) {
        const {done,value} = await leitor.read()
        if (done) break
        total += value.byteLength
        if (total > LIMITE_COMPROVANTE) {
          await leitor.cancel().catch(()=>{})
          return reply(413,{erro:'Limite de 5 MB'})
        }
        partes.push(value)
      }
    } finally { leitor.releaseLock() }
    const bytes = new Uint8Array(total)
    let pos = 0
    for (const parte of partes) { bytes.set(parte,pos); pos += parte.byteLength }
    if (!conteudoComprovante(bytes,mime)) return reply(400,{erro:'Conteúdo inválido'})
    const sha = await hash(bytes), path = caminhoComprovante(id,sha,mime)
    const bucket = admin.storage.from('pix-comprovantes')
    const {error:up} = await bucket.upload(path,bytes,{contentType:mime,upsert:false,cacheControl:'0'})
    if (up) {
      // Same bytes retry the same path. Only reuse an object if it has the exact hash.
      const {data:existente,error:leitura} = await bucket.download(path)
      if (leitura || !existente || existente.size !== total || await hash(new Uint8Array(await existente.arrayBuffer())) !== sha)
        return reply(503,{erro:'Falha no armazenamento'})
    }
    const {data:registro,error:err} = await admin.rpc('registrar_comprovante_pix',{p_id:id,p_hash_token:h,p_arquivo:path,p_sha256:sha,p_mime:mime,p_tamanho:total})
    if (err) {
      // Never remove an object after an ambiguous RPC response: another retry may have registered it.
      return reply(['23505','P0001','23514'].includes(err.code)?409:503,{erro:'Consulte a contribuição antes de tentar novamente. Não pague novamente.'})
    }
    return reply(201,{sucesso:true,comprovante_id:registro,status:'pendente'})
  } catch { return reply(503,{erro:'Serviço temporariamente indisponível'}) }
}
