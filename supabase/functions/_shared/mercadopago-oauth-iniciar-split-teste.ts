import { prepararAutorizacaoSplitTeste } from './mercadopago-oauth-split-teste.ts'

type Dependencias = {
  projeto: string; clientId: string; segredo: string
  guardar: (estado: string, verificador: string, vendedor: string) => Promise<boolean>
}

export async function iniciarOauthSplitTeste(req: Request, dep: Dependencias) {
  if (dep.projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || dep.segredo.length < 32) return {status:503}
  if (req.method !== 'POST') return {status:405}
  const recebido = req.headers.get('authorization')
  if (!recebido || !recebido.startsWith('Bearer ') || recebido.length > 1024) return {status:401}
  const encoder = new TextEncoder(), conteudo = encoder.encode('iniciar-oauth-split-teste')
  const esperado = await crypto.subtle.importKey('raw',encoder.encode(dep.segredo),{name:'HMAC',hash:'SHA-256'},false,['verify'])
  const recebidoKey = await crypto.subtle.importKey('raw',encoder.encode(recebido.slice(7)),{name:'HMAC',hash:'SHA-256'},false,['sign']).catch(()=>null)
  if (!recebidoKey || !await crypto.subtle.verify('HMAC',esperado,await crypto.subtle.sign('HMAC',recebidoKey,conteudo),conteudo)) return {status:401}
  const body: unknown = await req.json().catch(()=>null)
  if (!body || typeof body !== 'object' || !('vendedor_id' in body) ||
      typeof body.vendedor_id !== 'string' || !/^[1-9][0-9]{0,14}$/.test(body.vendedor_id)) return {status:400}
  try {
    const preparo = await prepararAutorizacaoSplitTeste(dep.projeto,dep.clientId)
    if (!await dep.guardar(preparo.estado,preparo.verificador,body.vendedor_id)) return {status:503}
    return {status:200,url:preparo.url}
  } catch { return {status:503} }
}
