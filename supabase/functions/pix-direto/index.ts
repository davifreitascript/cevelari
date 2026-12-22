import { createClient } from 'npm:@supabase/supabase-js@2'
import { aceiteValido } from '../_shared/legal.ts'
import { validarTurnstilePix } from '../_shared/turnstile-pix.ts'
import { gerarBRCode, formatarCentavos } from '../_shared/brcode-direto.ts'

const origens = new Set(['https://celevari.com.br', 'https://celevari.vercel.app', 'http://localhost:5173'])
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const hex = /^[a-f0-9]{64}$/
const mensagens: Record<string, [number, string]> = {
  PIX_ACEITE_LEGAL_OBRIGATORIO: [400, 'Leia e aceite os documentos vigentes.'],
  PIX_INDISPONIVEL: [409, 'O Pix direto não está disponível para este presente.'],
  PIX_VALOR_ACIMA_META: [409, 'O valor ultrapassa a meta disponível. Atualize a lista.'],
  PIX_TENTATIVA_INDISPONIVEL: [409, 'Não foi possível recuperar esta tentativa.'],
  PIX_LIMITE_TEMPORARIO: [429, 'Limite temporário atingido. Tente novamente mais tarde.'],
  PIX_DADOS_INVALIDOS: [400, 'Confira os dados da contribuição.'],
}

async function corpoLimitado(req: Request): Promise<unknown> {
  const leitor = req.body?.getReader()
  if (!leitor) throw new Error('JSON')
  const partes: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.byteLength
    if (total > 8192) { await leitor.cancel(); throw new Error('LIMITE') }
    partes.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const parte of partes) { bytes.set(parte, offset); offset += parte.byteLength }
  return JSON.parse(new TextDecoder().decode(bytes))
}

async function hashToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async req => {
  const origem = req.headers.get('origin')
  const cors: Record<string,string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  }
  if (origem && origens.has(origem)) cors['Access-Control-Allow-Origin'] = origem
  function responder(status: number, body: Record<string,unknown>) {
    return Response.json(body, { status, headers: cors })
  }
  if (origem && !origens.has(origem)) return responder(403, { erro: 'Origem não permitida.' })
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return responder(405, { erro: 'Use POST.' })
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return responder(415, { erro: 'Envie JSON.' })

  let entrada: unknown
  try { entrada = await corpoLimitado(req) } catch (falha) {
    return responder(falha instanceof Error && falha.message === 'LIMITE' ? 413 : 400, { erro: 'Solicitação inválida.' })
  }
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return responder(400, { erro: 'Solicitação inválida.' })
  const b = entrada as Record<string,unknown>
  const id = b.contribuicao_id
  const token = b.recuperacao_token
  if ((b.acao !== 'criar' && b.acao !== 'consultar' && b.acao !== 'informar') || typeof id !== 'string' || !uuid.test(id) ||
    typeof token !== 'string' || !hex.test(token)) return responder(400, { erro: 'Solicitação inválida.' })
  const criando = b.acao === 'criar'
  if (criando && ((b.ambiente !== 'teste' && b.ambiente !== 'producao') || typeof b.presente_id !== 'string' || !uuid.test(b.presente_id) ||
    typeof b.nome !== 'string' || !b.nome.trim() || b.nome.trim().length > 120 ||
    typeof b.valor_centavos !== 'number' || !Number.isSafeInteger(b.valor_centavos) ||
    b.valor_centavos < 1 || b.valor_centavos > 999999999999)) return responder(400, { erro: 'Confira os dados da contribuição.' })

  if (criando) {
    if (!aceiteValido(b.termos_versao,b.privacidade_versao,b.aceite_legal)) return responder(400,{erro:'Aceite legal obrigatório.'})
    if (b.ambiente === 'producao') {
      if ((origem !== 'https://celevari.com.br' && origem !== 'https://celevari.vercel.app') || b.valor_centavos < 500 || b.valor_centavos > 500000) {
        return responder(403, { erro: 'Origem inválida ou valor fora da faixa de R$ 5 a R$ 5.000.', sem_registro: true })
      }
    }
    const captcha = await validarTurnstilePix(b.turnstile_token,origem)
    if (captcha !== 'ok') return responder(captcha === 'invalido' ? 403 : 503, {
      erro: captcha === 'invalido' ? 'Verificação de segurança inválida. Tente novamente.' : 'Verificação temporariamente indisponível.',
      sem_registro:true,
    })
  }

  try {
    const url = Deno.env.get('SUPABASE_URL'), key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return responder(503, { erro: 'Pix temporariamente indisponível.' })
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const hash = await hashToken(token)
    if (b.acao === 'informar') {
      const {data,error}=await admin.rpc('pix2_informar_pagamento',{p_id:id,p_token_hash:hash})
      if (error || !['pendente','aprovado','rejeitado'].includes(data)) return responder(error?.code === '22023' ? 409 : 503,{erro:'Não foi possível registrar a declaração. Não pague novamente.'})
      return responder(200,{sucesso:true,contribuicao_id:id,declaracao_status:data})
    }
    const { data, error } = criando
      ? await admin.rpc('pix_direto_criar_com_aceite', { p_id:id, p_presente_id:b.presente_id, p_nome:b.nome, p_valor_centavos:b.valor_centavos, p_token_hash:hash, p_ambiente:b.ambiente, p_termos:b.termos_versao, p_privacidade:b.privacidade_versao, p_aceite:b.aceite_legal })
      : await admin.rpc('pix_direto_consultar_interno', { p_id:id, p_token_hash:hash })
    if (error) {
      const mensagem = Object.prototype.hasOwnProperty.call(mensagens,error.message) ? mensagens[error.message] : null
      if (mensagem) return responder(mensagem[0], { erro: mensagem[1] })
      console.error('Pix direto: falha na RPC', error.code)
      return responder(503, { erro: 'Não foi possível concluir a solicitação. Consulte a mesma tentativa.' })
    }
    if (!data || data.contribuicao_id !== id) return responder(404, { erro: 'Contribuição indisponível.' })
    if (data.ambiente !== 'teste' && data.ambiente !== 'producao') throw new Error('Ambiente')
    if (!['aguardando_pagamento','recebido_informado','prazo_encerrado','cancelado'].includes(data.status)) throw new Error('Status')
    const valor = formatarCentavos(Number(data.valor_centavos))
    const codigo = data.status === 'aguardando_pagamento' && typeof data.chave === 'string'
      ? gerarBRCode({ chave:data.chave, titular:data.titular, cidade:data.cidade, valorCentavos:Number(data.valor_centavos), txid:data.txid }) : null
    // Não devolver snapshot, hash, token, e-mail ou outros campos internos.
    return responder(200, {
      sucesso:true, metodo:'pix_direto', contribuicao_id:id, ambiente:data.ambiente,
      status:data.status, declaracao_elegivel:data.declaracao_elegivel === true, declaracao_status:data.declaracao_status ?? null, valor, txid:data.txid, formando_nome:data.formando_nome,
      presente_titulo:data.presente_titulo, nome_recebedor:data.titular,
      qr_code:codigo, pix_copia_cola:codigo, qr_code_base64:null, pix_expira_em:typeof data.pix_expira_em === 'string' ? data.pix_expira_em : null,
    })
  } catch {
    console.error('Pix direto: falha inesperada.')
    return responder(503, { erro: 'Não foi possível concluir a solicitação. Consulte a mesma tentativa.' })
  }
})
