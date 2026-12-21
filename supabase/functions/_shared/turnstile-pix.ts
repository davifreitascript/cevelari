export async function validarTurnstilePix(token: unknown, origem: string | null): Promise<'ok' | 'invalido' | 'indisponivel'> {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (!secret) return 'indisponivel'
  const hostname = origem === 'https://celevari.com.br' ? 'celevari.com.br'
    : origem === 'https://celevari.vercel.app' ? 'celevari.vercel.app'
    : origem === 'http://localhost:5173' ? 'localhost' : null
  if (!hostname || typeof token !== 'string' || !token || token.length > 2048) return 'invalido'
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret,response:token}),
      signal:AbortSignal.timeout(10000),
    })
    if (!response.ok) return 'indisponivel'
    const data = await response.json()
    return data.success === true && data.hostname === hostname && data.action === 'pix_direto'
      ? 'ok' : 'invalido'
  } catch { return 'indisponivel' }
}
