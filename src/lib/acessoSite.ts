import type { Session } from '@supabase/supabase-js'

export function contaVerificada(session: Session | null): boolean {
  return !!session?.user.email_confirmed_at && !!session.user.email && !session.user.is_anonymous
}

// Apenas destinos de conteúdo do próprio site; nunca redireciona para URLs externas.
export function retornoSeguro(valor: string | null): string | null {
  if (!valor || !valor.startsWith('/') || valor.startsWith('//') || valor.includes('\\')) return null
  try {
    const url = new URL(valor, 'https://celevari.com.br')
    if (url.origin !== 'https://celevari.com.br') return null
    if (!['/', '/turma', '/formandos', '/galeria', '/presentes', '/sobre', '/changelog', '/como-funciona', '/contato', '/conta', '/cadastro-formando'].includes(url.pathname)) return null
    return url.pathname + url.search + url.hash
  } catch { return null }
}
export const CHAVE_RETORNO = 'cv:retorno-login'
