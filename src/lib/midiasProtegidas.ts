import { cacheMidias } from './cacheMidias'
import { reduzirImagem } from './otimizarImagem'
import { supabase, identificarSessao } from './supabase'
import { contaVerificada } from './acessoSite'
import type { useAuth } from '../context/AuthContext'

export function escopoMidias(auth: ReturnType<typeof useAuth>) {
  const {session, loading, adminLoading, moderadorLoading, formandoLoading, isAdmin, isModerador, isFormando, formandoId, mfaVerificado} = auth
  const sessao = contaVerificada(session) ? identificarSessao(session) : null
  return sessao && !loading && !adminLoading && !moderadorLoading && !formandoLoading
    ? [sessao, isAdmin, isModerador, isFormando, formandoId, mfaVerificado].join(':') : ''
}
export function objetoMidia(src?: string | null) {
  if (!src) return null
  try {
    const url = new URL(src)
    if (url.origin !== new URL(import.meta.env.VITE_SUPABASE_URL).origin) return null
    const match = url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign|authenticated)\/(formandos|presentes|perfis-formandos|perfis-administradores|album-turma)\/(.+)$/)
    if (!match) return null
    return { bucket: match[1], caminho: decodeURIComponent(match[2]) }
  } catch { return null }
}
type Objeto = NonNullable<ReturnType<typeof objetoMidia>>
export const chaveMidia = (obj: Objeto, tamanho: number) => JSON.stringify([obj.bucket, obj.caminho, tamanho])
export const miniaturas = [192, 640, 1280] as const
type Job = { prioridade: number; executar: () => void }
const fila: Job[] = []
let ativos = 0
function despachar() {
  fila.sort((a,b)=>b.prioridade-a.prioridade)
  while (ativos < 4 && fila.length) { ativos++; fila.shift()!.executar() }
}
function enfileirar<T>(prioridade: number, tarefa: () => Promise<T>): Promise<T> {
  return new Promise((resolve,reject)=>{
    fila.push({prioridade, executar:()=>{void tarefa().then(resolve,reject).finally(()=>{ativos--;despachar()})}})
    despachar()
  })
}
export function obterOriginal(escopo: string, obj: Objeto, prioridade: number) {
  return cacheMidias.obter(escopo, chaveMidia(obj, 0), ()=>enfileirar(prioridade, async()=>{
    const {data: sessao} = await supabase.auth.getSession()
    const identidade = identificarSessao(sessao.session)
    if (!cacheMidias.ativo(escopo) || !identidade || !escopo.startsWith(identidade+':')) throw new Error('Sessão alterada')
    // A requisição usa o token do usuário e as políticas SELECT existentes, sem URL pública.
    const {data,error} = await supabase.storage.from(obj.bucket).download(obj.caminho, {}, {cache:'no-store'})
    if (error || !data || !['image/jpeg','image/png','image/webp'].includes(data.type.split(';')[0])) throw new Error('Imagem indisponível')
    return data
  }))
}
export async function obterMiniatura(escopo: string, obj: Objeto, tamanho: number, prioridade: number) {
  const chave = chaveMidia(obj,tamanho)
  const existente = cacheMidias.ler(escopo,chave)
  if (existente) return existente
  const original = await obterOriginal(escopo,obj,prioridade)
  const validade = cacheMidias.validadeRestante(escopo,chaveMidia(obj,0))
  return cacheMidias.obter(escopo,chave,async()=>{
    try { return await reduzirImagem(original,tamanho,.78) } catch { return original }
  },validade)
}
export function previaMidia(escopo: string, obj: Objeto) {
  for (const tamanho of miniaturas) {
    const blob = cacheMidias.ler(escopo,chaveMidia(obj,tamanho))
    if (blob) return blob
  }
  return null
}
