import { criarPagamentoSplitTeste } from './mercadopago-payments-criar-split-teste.ts'

type Rpc={data:unknown;error:unknown}
type Banco={rpc:(nome:string,args?:Record<string,unknown>)=>PromiseLike<Rpc>}
type Dependencias={projeto:string;segredo:string;banco:Banco;enviar:typeof fetch;diagnosticar?:(etapa:string)=>void}

// Uma autorização pontual inicia apenas a mesma reserva idempotente do teste.
export async function repetirPagamentoSplitTeste(req:Request,dep:Dependencias) {
  if(dep.projeto !== 'https://lutsejvjiinjvzgrjtrw.supabase.co' || dep.segredo.length < 32) return {status:503,resultado:'indisponivel'}
  if(req.method !== 'POST') return {status:405,resultado:'metodo_invalido'}
  const token=req.headers.get('x-diagnostico-teste')
  if(!token || !/^[0-9a-f]{64}$/.test(token)) return {status:401,resultado:'nao_autorizado'}
  try {
    const auth=await dep.banco.rpc('mp_split_teste_consumir_diagnostico',{p_token:token})
    if(auth.error || auth.data !== true) return {status:401,resultado:'nao_autorizado'}
    const interna=new Request('https://teste.invalid',{method:'POST',headers:{Authorization:'Bearer '+dep.segredo}})
    return await criarPagamentoSplitTeste(interna,dep)
  } catch { return {status:503,resultado:'criacao_nao_confirmada'} }
}
