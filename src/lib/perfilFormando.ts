import { supabase } from './supabase'
export const coresPerfil = [
  { valor: '#9b794b', nome: 'Dourado' }, { valor: '#325f58', nome: 'Verde' },
  { valor: '#536d9a', nome: 'Azul' }, { valor: '#795d87', nome: 'Lilás' },
  { valor: '#a05d65', nome: 'Rosé' }, { valor: '#4d4d50', nome: 'Grafite' },
] as const
export const bucketPerfil = 'perfis-formandos'
export interface FormandoBase { id: string; nome: string; curso: string; mensagem: string | null; foto_url: string | null }
export interface Personalizacao { formando_id: string; bio: string | null; avatar_path: string | null; capa_path: string | null; cor: string; posicao_capa: number }
export const camposPerfil = 'formando_id,bio,avatar_path,capa_path,cor,posicao_capa'
export function perfilPadrao(id: string): Personalizacao {
  return { formando_id: id, bio: null, avatar_path: null, capa_path: null, cor: coresPerfil[0].valor, posicao_capa: 50 }
}
export function imagemPerfil(path: string | null | undefined, id: string) {
  if (!path || !path.startsWith(id + '/') || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(path)) return null
  return supabase.storage.from(bucketPerfil).getPublicUrl(path).data.publicUrl
}
export function corPerfil(cor?: string) { return coresPerfil.find(c => c.valor === cor)?.valor ?? coresPerfil[0].valor }
