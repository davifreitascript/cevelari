import { supabase } from './supabase'
import { escolherAvatarOficial } from './perfilPainel'
export const coresPerfil = [
  { valor: '#9b794b', nome: 'Dourado' }, { valor: '#325f58', nome: 'Verde' },
  { valor: '#536d9a', nome: 'Azul' }, { valor: '#795d87', nome: 'Lilás' },
  { valor: '#a05d65', nome: 'Rosé' }, { valor: '#4d4d50', nome: 'Grafite' },
] as const
export const bucketPerfil = 'perfis-formandos'
export const bucketPerfilAdmin = 'perfis-administradores'
export type BucketPerfil = typeof bucketPerfil | typeof bucketPerfilAdmin
export interface FormandoBase { id: string; nome: string; curso: string; mensagem: string | null; foto_url: string | null; username?: string | null; entrada?: string | null }
export interface Personalizacao { formando_id: string; bio: string | null; avatar_path: string | null; capa_path: string | null; cor: string; posicao_capa: number; nome_exibicao: string | null; username: string | null }
export const camposPerfil = 'formando_id,bio,avatar_path,capa_path,cor,posicao_capa,nome_exibicao,username'
export function perfilPadrao(id: string): Personalizacao {
  return { formando_id: id, bio: null, avatar_path: null, capa_path: null, cor: coresPerfil[0].valor, posicao_capa: 50, nome_exibicao: null, username: null }
}
// A promoção preserva somente referências herdadas autorizadas pelo banco.
// O Storage continua validando cada leitura, inclusive para usuários da equipe.
export function resolverMidiaPerfil(path: string | null | undefined, id: string, bucket:BucketPerfil=bucketPerfil): {bucket:BucketPerfil;path:string} | null {
  if (!path) return null
  if (bucket === bucketPerfilAdmin && path.startsWith('formando:')) {
    const origem=path.slice('formando:'.length)
    if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(origem)) return null
    return {bucket:bucketPerfil,path:origem}
  }
  if (!path.startsWith(id + '/') || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(path)) return null
  return {bucket,path}
}
export function imagemPerfil(path: string | null | undefined, id: string, bucket:BucketPerfil=bucketPerfil) {
  const midia=resolverMidiaPerfil(path,id,bucket)
  return midia ? supabase.storage.from(midia.bucket).getPublicUrl(midia.path).data.publicUrl : null
}
export function corPerfil(cor?: string) { return coresPerfil.find(c => c.valor === cor)?.valor ?? coresPerfil[0].valor }

export interface PerfilPrivado { nascimento: string | null; nome_alterado_em: string | null }
export const perfilPrivadoPadrao: PerfilPrivado = { nascimento:null, nome_alterado_em:null }
export function proximaMudancaNome(ultima: string | null): Date | null {
  if (!ultima) return null
  const data=new Date(new Date(ultima).getTime()+14*24*60*60*1000)
  return Number.isFinite(data.getTime()) ? data : null
}
export function dataLocalNascimento(data:string|null) {
  if(!data || !/^\d{4}-\d{2}-\d{2}$/.test(data))return ''
  return data.split('-').reverse().join('/')
}
export function normalizarNomePerfil(nome:string) { return nome.trim().replace(/\s+/g,' ') }

// A foto histórica é conservada apenas quando não existe avatar personalizado.
// Uma referência personalizada indisponível nunca faz ressurgir uma foto anterior.
export function avatarOficial(path: string | null | undefined, id: string, legado?: string | null, bucket: BucketPerfil = bucketPerfil) {
  return escolherAvatarOficial(path, bucket===bucketPerfilAdmin?null:legado, supabase.storage.from('formandos').getPublicUrl('').data.publicUrl, p=>imagemPerfil(p,id,bucket))
}
