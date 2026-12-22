import { supabase } from './supabase'

export async function uploadImagemSeguro(bucket: 'formandos' | 'presentes' | 'album-turma', arquivo: Blob): Promise<{ path: string; publicUrl: string | null }> {
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) throw new Error('Sessão inválida.')
  const resposta = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-imagem-seguro?bucket=${bucket}`, {
    method: 'POST',
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': arquivo.type },
    body: arquivo,
  })
  const resultado = await resposta.json()
  if (!resposta.ok || typeof resultado.path !== 'string') throw new Error('Não foi possível enviar a imagem.')
  return resultado
}
