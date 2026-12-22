import { createClient } from 'npm:@supabase/supabase-js@2'

import { cabecalhosJson, origemPermitida, lerJsonLimitado, ErroCorpo } from '../_shared/http-seguro.ts'

Deno.serve(async (req) => {
  const corsHeaders = cabecalhosJson(req)
  function resposta(body: Record<string, unknown>, status = 200) {
    return Response.json(body, { status, headers: corsHeaders })
  }
  if (!origemPermitida(req)) return resposta({ erro: 'Origem não permitida.' }, 403)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return resposta({ erro: 'Método não permitido.' }, 405)
  }

  try {
    const { token } = await lerJsonLimitado(req, 2048)

    // Confere o formato do token.
    if (
      typeof token !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return resposta({ valido: false })
    }

    // Calcula o hash SHA-256.
    const dados = new TextEncoder().encode(token)
    const hashBuffer = await crypto.subtle.digest('SHA-256', dados)

    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')

    // Consulta o banco pelo hash.
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Limite por token, independente de cabeçalhos de IP manipuláveis.
    const { data: permitido, error: erroLimite } = await supabaseAdmin.rpc('reservar_validacao_convite', { p_chave: tokenHash })
    if (erroLimite) return resposta({ erro: 'Não foi possível validar o link.' }, 503)
    if (!permitido) return Response.json({ erro: 'Muitas tentativas. Tente novamente em um minuto.' }, { status: 429, headers: { ...corsHeaders, 'Retry-After': '60' } })

    const { data, error } = await supabaseAdmin
      .from('links_cadastro_formandos')
      .select('id')
      .eq('token_hash', tokenHash)
      .is('usado_em', null)
      .gt('expira_em', new Date().toISOString())
      .maybeSingle()

    if (error) {
      console.error('Erro ao validar link:', error.code)
      return resposta({ erro: 'Não foi possível validar o link.' }, 500)
    }

    return resposta({
      valido: Boolean(data),
    })
  } catch (error) {
    if (error instanceof ErroCorpo) return resposta({ erro: 'Solicitação inválida.' }, error.status)
    console.error('Erro interno ao validar link.')
    return resposta({ erro: 'Erro interno na validação.' }, 500)
  }
})
