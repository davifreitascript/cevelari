import { validarTokenVendedorTeste } from './mercadopago-oauth-split-teste.ts'

// Apenas o projeto isolado pode executar este fluxo experimental.
const PROJETO = 'https://lutsejvjiinjvzgrjtrw.supabase.co'
const CALLBACK = PROJETO + '/functions/v1/mp-split-teste-oauth-callback'
type Tentativa = {verificador: string; vendedor_id: string}
type Dependencias = {
  projeto: string
  clientId: string
  clientSecret: string
  consumir: (estado: string) => Promise<Tentativa | null>
  salvar: (vendedorId: string, accessToken: string, refreshToken: string, expiraEm: string) => Promise<boolean>
  enviar: typeof fetch
  agora: () => number
}

// Retorna apenas um resultado genérico; credenciais e códigos não são expostos.
export async function processarCallbackSplitTeste(req: Request, dep: Dependencias) {
  if (dep.projeto !== PROJETO || !/^[1-9][0-9]{1,19}$/.test(dep.clientId) || !dep.clientSecret) return 503
  if (req.method !== 'GET') return 405
  const parametros = new URL(req.url).searchParams
  const estados = parametros.getAll('state'), codigos = parametros.getAll('code')
  if (estados.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(estados[0]) ||
      codigos.length !== 1 || !/^[A-Za-z0-9._-]{1,512}$/.test(codigos[0]) || parametros.has('error')) return 400
  try {
    const tentativa = await dep.consumir(estados[0])
    if (!tentativa || !/^[A-Za-z0-9_-]{43}$/.test(tentativa.verificador) ||
        !/^[1-9][0-9]{0,14}$/.test(tentativa.vendedor_id)) return 400
    const resposta = await dep.enviar('https://api.mercadopago.com/oauth/token', {
      method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'},
      body:JSON.stringify({client_id:dep.clientId,client_secret:dep.clientSecret,grant_type:'authorization_code',
        code:codigos[0],code_verifier:tentativa.verificador,redirect_uri:CALLBACK,test_token:'true'}),
      signal:AbortSignal.timeout(10000),
    })
    if (!resposta.ok) return 503
    const token: unknown = await resposta.json()
    if (!validarTokenVendedorTeste(token,tentativa.vendedor_id)) return 503
    const dados = token as {access_token:string;refresh_token:string;expires_in:number}
    if (dados.expires_in > 366 * 86400) return 503
    const expiraEm = new Date(dep.agora() + dados.expires_in * 1000).toISOString()
    if (!await dep.salvar(tentativa.vendedor_id,dados.access_token,dados.refresh_token,expiraEm)) return 503
    return 200
  } catch { return 503 }
}
