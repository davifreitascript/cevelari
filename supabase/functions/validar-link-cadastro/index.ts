import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function resposta(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return resposta({ erro: 'Método não permitido.' }, 405)
  }

  try {
    const { token } = await req.json()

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

    const { data, error } = await supabaseAdmin
      .from('links_cadastro_formandos')
      .select('id')
      .eq('token_hash', tokenHash)
      .is('usado_em', null)
      .gt('expira_em', new Date().toISOString())
      .maybeSingle()

    if (error) {
      console.error('Erro ao validar link:', error)
      return resposta({ erro: 'Não foi possível validar o link.' }, 500)
    }

    return resposta({
      valido: Boolean(data),
    })
  } catch (error) {
    console.error('Erro interno:', error)
    return resposta({ erro: 'Erro interno na validação.' }, 500)
  }
})