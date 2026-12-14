import { createClient } from 'npm:@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

function responder(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers })
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

function aleatorio() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

async function sha256(texto: string) {
  const bytes = new TextEncoder().encode(texto)
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }

  if (req.method !== 'POST') {
    return responder(405, { erro: 'Use o método POST.' })
  }

  const token = req.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1]
  if (!token) {
    return responder(401, { erro: 'Entre na sua conta de formando.' })
  }

  const clientId = Deno.env.get('MP_CLIENT_ID')
  const redirectUri = Deno.env.get('MP_REDIRECT_URI')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!clientId || !redirectUri || !supabaseUrl || !serviceKey) {
    return responder(500, { erro: 'Configuração de conexão incompleta.' })
  }

  try {
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: auth, error: erroAuth } = await admin.auth.getUser(token)
    if (erroAuth || !auth.user) {
      return responder(401, { erro: 'Sessão inválida. Entre novamente.' })
    }

    const { data: formando, error: erroConsulta } = await admin
      .from('formandos')
      .select('id')
      .eq('auth_user_id', auth.user.id)
      .maybeSingle()

    if (erroConsulta) {
      console.error('Falha ao consultar vínculo do formando:', erroConsulta.code)
      return responder(500, { erro: 'Não foi possível consultar o cadastro.' })
    }

    if (!formando) {
      return responder(403, { erro: 'Esta conta não possui cadastro de formando.' })
    }

    const state = aleatorio()
    const verifier = aleatorio()
    const hash = await sha256(state)
    const stateHash = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
    const challenge = base64url(await sha256(verifier))

    const { error: erroTentativa } = await admin
      .from('mercadopago_oauth_tentativas')
      .insert({
        formando_id: formando.id,
        state_hash: stateHash,
        code_verifier: verifier,
      })

    if (erroTentativa) {
      console.error('Falha ao registrar tentativa OAuth:', erroTentativa.code)
      return responder(500, { erro: 'Não foi possível iniciar a conexão.' })
    }

    const url = new URL('https://auth.mercadopago.com.br/authorization')
    url.search = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      platform_id: 'mp',
      redirect_uri: redirectUri,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString()

    return responder(200, { authorization_url: url.toString() })
  } catch {
    return responder(500, { erro: 'Falha temporária ao iniciar a conexão.' })
  }
})