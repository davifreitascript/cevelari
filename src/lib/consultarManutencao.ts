import { supabase } from './supabase'
import type { AvisoManutencao } from './manutencao'

export interface ConsultaManutencao {
  aviso: AvisoManutencao
  ajusteRelogio: number
}

export async function consultarManutencao(): Promise<ConsultaManutencao> {
  const inicio = Date.now()
  const { data, error } = await supabase.rpc('consultar_aviso_manutencao')
  if (error || !data || typeof data.ativo !== 'boolean' ||
    typeof data.mensagem !== 'string' || typeof data.atualizado_em !== 'string') {
    throw new Error('Não foi possível consultar a manutenção.')
  }
  const agoraServidor = Date.parse(data.agora_servidor)
  if (!Number.isFinite(agoraServidor)) throw new Error('Horário indisponível.')
  return {
    aviso: {
      ativo: data.ativo,
      mensagem: data.mensagem,
      previsao_fim: data.previsao_fim,
      atualizado_em: data.atualizado_em,
    },
    ajusteRelogio: agoraServidor - (inicio + Date.now()) / 2,
  }
}
