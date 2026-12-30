import { supabase } from './supabase'

export async function uploadImagemSeguro(bucket: 'formandos' | 'presentes' | 'album-turma' | 'perfis-formandos' | 'perfis-administradores', arquivo: Blob): Promise<{ path: string; publicUrl: string | null }> {
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) throw new Error('Sessão inválida.')
  const resposta = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-imagem-seguro?bucket=${bucket}`, {
    method: 'POST',
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': arquivo.type },
    body: arquivo,
  })
  const resultado = await resposta.json().catch(() => null)
  const path = resultado?.path
  const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
  const pattern = new RegExp('^' + ((bucket === 'presentes' || bucket === 'perfis-formandos' || bucket === 'perfis-administradores') ? uuid + '/' : '') + uuid + '[.](jpg|png|webp)$', 'i')
  if (!resposta.ok || typeof path !== 'string' || !pattern.test(path)) throw new Error('Não foi possível enviar a imagem.')
  const publicUrl = bucket === 'album-turma' ? null : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
  if (resultado.publicUrl !== publicUrl) throw new Error('Resposta de envio inválida.')
  return { path, publicUrl }
}
