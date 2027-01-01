// Captura apenas a identidade do convite antes de o SDK remover o fragmento.
// A leitura local não autentica ninguém: o SDK e o servidor validam o token.
export function identidadeToken(token: string): string | null {
  try {
    const parte = token.split('.')[1]
    const payload = JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/')))
    if (typeof payload.sub !== 'string' || !payload.sub || typeof payload.session_id !== 'string' || !payload.session_id) return null
    return `${payload.sub}:${payload.session_id}`
  } catch { return null }
}

export function identidadeConvite(url: string): string | null {
  const endereco = new URL(url)
  if (endereco.pathname !== '/definir-senha') return null
  const hash = new URLSearchParams(endereco.hash.slice(1))
  if ([hash, endereco.searchParams].some(p => ['error', 'error_code', 'error_description'].some(chave => p.has(chave)))) return null
  if (hash.get('type') !== 'invite' || !hash.get('refresh_token')) return null
  return identidadeToken(hash.get('access_token') ?? '')
}

export function conviteCorresponde(convite: string | null, sessao: string | null): boolean {
  return !!convite && convite === sessao
}
