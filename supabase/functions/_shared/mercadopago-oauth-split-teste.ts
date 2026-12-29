// Utilitário de laboratório, sem rotas nem chamadas HTTP. O verificador e o
// estado devem ser armazenados com validade curta e consumo único no servidor.
const PROJETO_TESTE = 'https://lutsejvjiinjvzgrjtrw.supabase.co'
const REDIRECT_TESTE = PROJETO_TESTE + '/functions/v1/mp-split-teste-oauth-callback'

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export async function prepararAutorizacaoSplitTeste(projeto: string, clientId: string) {
  if (projeto !== PROJETO_TESTE || !/^[1-9][0-9]{1,19}$/.test(clientId)) {
    throw new Error('Configuração de teste inválida')
  }
  const estado = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const verificador = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const desafio = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))))
  const url = new URL('https://auth.mercadopago.com.br/authorization')
  url.search = new URLSearchParams({
    client_id: clientId, response_type: 'code', platform_id: 'mp', redirect_uri: REDIRECT_TESTE,
    state: estado, code_challenge: desafio, code_challenge_method: 'S256',
  }).toString()
  return { url: url.toString(), estado, verificador }
}

// No OAuth, o tipo TEST é exclusivo de sandbox. O Mercado Pago pode omitir
// live_mode; se informado, deve ser false. A identidade deve corresponder.
export function validarTokenVendedorTeste(resposta: unknown, vendedorEsperado: string) {
  if (!resposta || typeof resposta !== 'object' || !/^[1-9][0-9]{0,14}$/.test(vendedorEsperado)) return false
  const dados = resposta as Record<string, unknown>
  return (dados.live_mode === false || !Object.hasOwn(dados,'live_mode')) &&
    typeof dados.user_id === 'number' && Number.isSafeInteger(dados.user_id) &&
    String(dados.user_id) === vendedorEsperado && typeof dados.access_token === 'string' && /^TEST-\S+$/.test(dados.access_token) &&
    typeof dados.refresh_token === 'string' && dados.refresh_token.length > 0 &&
    typeof dados.expires_in === 'number' && Number.isSafeInteger(dados.expires_in) && dados.expires_in > 0
}
