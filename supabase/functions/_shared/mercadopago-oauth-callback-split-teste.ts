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
  diagnosticar?: (etapa: string) => void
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
        !/^[1-9][0-9]{0,14}$/.test(tentativa.vendedor_id)) { dep.diagnosticar?.('tentativa_indisponivel'); return 400 }
    const resposta = await dep.enviar('https://api.mercadopago.com/oauth/token', {
      method:'POST', headers:{'Content-Type':'application/json', Accept:'application/json'},
      body:JSON.stringify({client_id:dep.clientId,client_secret:dep.clientSecret,grant_type:'authorization_code',
        code:codigos[0],code_verifier:tentativa.verificador,redirect_uri:CALLBACK,test_token:'true'}),
      signal:AbortSignal.timeout(10000),
    })
    if (!resposta.ok) { dep.diagnosticar?.(`provedor_http_${resposta.status}`); return 503 }
    const token: unknown = await resposta.json()
    if (!validarTokenVendedorTeste(token,tentativa.vendedor_id)) {
      if (!token || typeof token !== 'object') dep.diagnosticar?.('resposta_invalida')
      else {
        const t = token as Record<string,unknown>
        if (t.live_mode !== false) {
          dep.diagnosticar?.(t.live_mode === true ? 'ambiente_flag_producao' : t.live_mode == null ? 'ambiente_flag_ausente' : 'ambiente_flag_invalida')
          if (typeof t.access_token === 'string') {
            dep.diagnosticar?.(t.access_token.startsWith('TEST-') ? 'token_prefixo_teste' : t.access_token.startsWith('APP_USR-') ? 'token_prefixo_app_usr' : 'token_prefixo_outro')
          }
          dep.diagnosticar?.(typeof t.user_id === 'number' && String(t.user_id) === tentativa.vendedor_id ? 'vendedor_corresponde' : 'vendedor_divergente')
        }
        else if (typeof t.user_id !== 'number' || String(t.user_id) !== tentativa.vendedor_id) dep.diagnosticar?.('vendedor_incompativel')
        else dep.diagnosticar?.('credencial_incompleta')
      }
      return 503
    }
    const dados = token as {access_token:string;refresh_token:string;expires_in:number}
    if (dados.expires_in > 366 * 86400) { dep.diagnosticar?.('validade_incompativel'); return 503 }
    const expiraEm = new Date(dep.agora() + dados.expires_in * 1000).toISOString()
    if (!await dep.salvar(tentativa.vendedor_id,dados.access_token,dados.refresh_token,expiraEm)) { dep.diagnosticar?.('cofre_indisponivel'); return 503 }
    dep.diagnosticar?.('conexao_concluida')
    return 200
  } catch { dep.diagnosticar?.('erro_na_conexao'); return 503 }
}
