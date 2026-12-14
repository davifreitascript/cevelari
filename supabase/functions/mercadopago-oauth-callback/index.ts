
import { createClient } from 'npm:@supabase/supabase-js@2'

interface TentativaOAuth {
  formando_id: string
  code_verifier: string
}

const PAINEL_URL = 'https://celevari.vercel.app/formando/painel'

function redirecionar(status: string) {
  const url = new URL(PAINEL_URL)
  url.searchParams.set('mercadopago', status)

  return new Response(null, {
    status: 303,
    headers: {
      Location: url.toString(),
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  })
}

async function gerarHash(texto: string) {
  const bytes = new TextEncoder().encode(texto)
  const hash = await crypto.subtle.digest('SHA-256', bytes)

  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
}

function paraBase64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
}

async function criptografar(texto: string, chave: CryptoKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12))

  const resultado = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    chave,
    new TextEncoder().encode(texto),
  )

  return `v1:${paraBase64(iv)}:${paraBase64(new Uint8Array(resultado))}`
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') {
    return new Response('Método não permitido.', { status: 405 })
  }

  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')

  if (url.searchParams.has('error')) {
    return redirecionar('cancelado')
  }

  if (!code || !state || !/^[A-Za-z0-9_-]{43}$/.test(state)) {
    return redirecionar('invalido')
  }

  try {
    const clientId = Deno.env.get('MP_CLIENT_ID')
    const clientSecret = Deno.env.get('MP_CLIENT_SECRET')
    const redirectUri = Deno.env.get('MP_REDIRECT_URI')
    const encryptionKey = Deno.env.get('MP_ENCRYPTION_KEY')
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (
      !clientId || !clientSecret || !redirectUri ||
      !encryptionKey || !supabaseUrl || !serviceKey
    ) {
      throw new Error('Configuração incompleta.')
    }

    const chaveBytes = Uint8Array.from(
      atob(encryptionKey),
      char => char.charCodeAt(0),
    )

    if (chaveBytes.length !== 32) {
      throw new Error('Chave de criptografia inválida.')
    }

    const chave = await crypto.subtle.importKey(
      'raw',
      chaveBytes,
      { name: 'AES-GCM' },
      false,
      ['encrypt'],
    )

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })

    const stateHash = await gerarHash(state)
    const novoBloqueioId = crypto.randomUUID()

    const { data: tentativa, error: erroTentativa } =
      await admin
        .rpc('validar_e_bloquear_oauth_mercadopago', {
          p_state_hash: stateHash,
          p_bloqueio_id: novoBloqueioId,
        })
        .maybeSingle()
        .overrideTypes<TentativaOAuth, { merge: false }>()

    if (erroTentativa) {
      throw new Error('Falha ao validar a tentativa OAuth.')
    }

    if (!tentativa || !tentativa.code_verifier) {
      return redirecionar('invalido')
    }

    // Troca o código de autorização pelos tokens.
    const resposta = await fetch(
      'https://api.mercadopago.com/oauth/token',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: tentativa.code_verifier,
        }),
        signal: AbortSignal.timeout(15000),
      },
    )

    const dados = await resposta.json()

    if (!resposta.ok) {
      console.error('Mercado Pago retornou HTTP:', resposta.status)
      return redirecionar('erro')
    }

    if (
      typeof dados.access_token !== 'string' ||
      !dados.access_token ||
      typeof dados.refresh_token !== 'string' ||
      !dados.refresh_token ||
      !/^\d+$/.test(String(dados.user_id)) ||
      !Number.isSafeInteger(dados.expires_in) ||
      dados.expires_in <= 0
    ) {
      throw new Error('Resposta de autorização inválida.')
    }

    const accessToken = await criptografar(
      dados.access_token,
      chave,
    )

    const refreshToken = await criptografar(
      dados.refresh_token,
      chave,
    )

    const expiraEm = new Date(
      Date.now() + dados.expires_in * 1000,
    ).toISOString()


    // Salva a conexão e libera o bloqueio atomicamente.
    const { data: finalizado, error: erroConexao } =
      await admin.rpc('finalizar_oauth_mercadopago', {
        p_formando_id: tentativa.formando_id,
        p_bloqueio_id: novoBloqueioId,
        p_mp_user_id: String(dados.user_id),
        p_access_token: accessToken,
        p_refresh_token: refreshToken,
        p_expira_em: expiraEm,
      })

    if (erroConexao) {
      console.error(
        'Falha ao salvar conexão:',
        erroConexao.code,
      )

      return redirecionar(
        erroConexao.code === '23505'
          ? 'conta_em_uso'
          : 'erro',
      )
    }

    if (finalizado !== true) {
      return redirecionar('erro')
    }

    return redirecionar('sucesso')
  } catch {
    console.error('Falha no callback do Mercado Pago.')
    return redirecionar('erro')
  }
})