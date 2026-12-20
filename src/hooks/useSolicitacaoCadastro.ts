import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type StatusCadastro = 'aguardando_confirmacao' | 'pendente' | 'aprovado' | 'recusado'
type Estado = { id: string; status: StatusCadastro | null; erro: boolean }

export function useSolicitacaoCadastro(id: string | null) {
  const [estado, setEstado] = useState<Estado | null>(null)
  useEffect(() => {
    if (!id) return
    let ativo = true
    async function consultar() {
      try {
        const { data, error } = await supabase.from('solicitacoes_cadastro_formando')
          .select('status').eq('auth_user_id', id!).maybeSingle()
        if (ativo) setEstado({ id: id!, status: error ? null : data?.status ?? null, erro: !!error })
      } catch {
        if (ativo) setEstado({ id: id!, status: null, erro: true })
      }
    }
    void consultar()
    return () => { ativo = false }
  }, [id])
  const atual = id && estado?.id === id ? estado : null
  return { status: atual?.status ?? null, erro: atual?.erro ?? false, carregando: !!id && !atual }
}
