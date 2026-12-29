// Configuração de laboratório: o projeto de produção nunca é aceito.
export function projetoDeTeste(url: string | undefined) {
  return url === 'https://lutsejvjiinjvzgrjtrw.supabase.co'
}

export async function autorizarProcessador(recebido: string | null, esperado: string | undefined) {
  if (!esperado || esperado.length < 32 || !recebido || recebido.length > 1024 || !recebido.startsWith('Bearer ')) return false
  const token = recebido.slice(7)
  if (token.length < 32) return false
  const encoder = new TextEncoder()
  const dados = encoder.encode('autorizacao-processador-orders-teste')
  const chaveEsperada = await crypto.subtle.importKey('raw', encoder.encode(esperado), {name:'HMAC',hash:'SHA-256'}, false, ['verify'])
  const chaveRecebida = await crypto.subtle.importKey('raw', encoder.encode(token), {name:'HMAC',hash:'SHA-256'}, false, ['sign'])
  const assinatura = await crypto.subtle.sign('HMAC', chaveRecebida, dados)
  return await crypto.subtle.verify('HMAC', chaveEsperada, assinatura, dados)
}

export function assinaturaDentroDoPrazo(assinatura: string, agora = Date.now()) {
  const valores = assinatura.split(',').map(p => p.trim().split('=')).filter(p => p[0] === 'ts' && p.length === 2)
  if (valores.length !== 1 || !/^\d{10,13}$/.test(valores[0][1])) return false
  const valor = Number(valores[0][1])
  const milissegundos = valores[0][1].length === 10 ? valor * 1000 : valor
  return Number.isSafeInteger(milissegundos) && Math.abs(agora - milissegundos) <= 5 * 60 * 1000
}
