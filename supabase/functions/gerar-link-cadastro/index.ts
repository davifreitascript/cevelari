import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function resposta(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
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
    const authorization = req.headers.get('Authorization')

    if (!authorization?.startsWith('Bearer ')) {
      return resposta({ erro: 'Autenticação necessária.' }, 401)
    }

    const tokenUsuario = authorization.replace('Bearer ', '')

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    // Verifica a identidade do usuário.
    const supabaseUsuario = createClient(supabaseUrl, anonKey)

    const { data: usuarioData, error: usuarioError } =
      await supabaseUsuario.auth.getUser(tokenUsuario)

    if (usuarioError || !usuarioData.user) {
      return resposta({ erro: 'Sessão inválida.' }, 401)
    }

    // Verifica se o usuário é administrador.
    const supabaseAutenticado = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: authorization,
        },
      },
    })

    const { data: ehAdmin, error: adminError } =
      await supabaseAutenticado.rpc('is_admin')

    if (adminError || ehAdmin !== true) {
      return resposta({ erro: 'Acesso não autorizado.' }, 403)
    }

    // Gera um token aleatório de 32 bytes.
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const token = Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')

    // Calcula o hash SHA-256 do token.
    const dados = new TextEncoder().encode(token)
    const hashBuffer = await crypto.subtle.digest('SHA-256', dados)

    const tokenHash = Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')

    // Define validade de 7 dias.
    const expiraEm = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000,
    ).toISOString()

    // Insere usando a chave administrativa no backend.
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
    )

    const { data, error } = await supabaseAdmin
      .from('links_cadastro_formandos')
      .insert({
        token_hash: tokenHash,
        expira_em: expiraEm,
        criado_por: usuarioData.user.id,
      })
      .select('id, expira_em')
      .single()

    if (error) {
      console.error('Erro ao criar link:', error)
      return resposta({ erro: 'Não foi possível gerar o link.' }, 500)
    }

    // O token original é entregue somente ao administrador.
    return resposta({
      sucesso: true,
      id: data.id,
      token,
      expira_em: data.expira_em,
    })
  } catch (error) {
    console.error('Erro interno:', error)
    return resposta({ erro: 'Erro interno ao gerar o link.' }, 500)
  }
})