import type { GrupoChangelog } from '../data/changelog'
import type { AvisoManutencao } from './manutencao'

export type TipoNotificacao = 'novidade' | 'manutencao' | 'conta' | 'pix' | 'admin' | 'social'
export type NotificacaoCentral = {
  id: string
  tipo: TipoNotificacao
  titulo: string
  descricao: string
  data?: string
  destino?: string
}

export const LIMITE_NOVIDADES = 8
export const LIMITE_LEITURAS = 100

export function novidadesPublicas(historico: readonly GrupoChangelog[]): NotificacaoCentral[] {
  return historico.flatMap(grupo => grupo.items.map(item => ({
    id: 'changelog:' + grupo.date + ':' + item.title,
    tipo: 'novidade' as const, titulo: item.title, descricao: item.description,
    data: grupo.date, destino: '/changelog',
  }))).slice(0, LIMITE_NOVIDADES)
}

export function avisoAtual(aviso?: AvisoManutencao | null): NotificacaoCentral[] {
  return aviso?.ativo ? [{
    id: 'manutencao:' + aviso.atualizado_em, tipo: 'manutencao',
    titulo: 'Manutenção em andamento', descricao: aviso.mensagem,
    data: aviso.atualizado_em,
  }] : []
}

export function chaveLeitura(usuario: string | null) {
  return 'celevari.central.lidas.v1:' + (usuario ?? 'visitante')
}

export function lerIds(raw: string | null): string[] {
  try {
    const ids: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length <= 300))].slice(-LIMITE_LEITURAS) : []
  } catch { return [] }
}

export function marcarIds(anteriores: readonly string[], ids: readonly string[]): string[] {
  return [...new Set([...anteriores.filter(id => !ids.includes(id)), ...ids])].slice(-LIMITE_LEITURAS)
}

export function cadastroNotificacao(status: unknown, data: string | null, formando: boolean): NotificacaoCentral[] {
  if (status === 'aprovado' && formando) return [{
    id: 'conta:aprovado:' + (data ?? ''), tipo: 'conta', titulo: 'Cadastro aprovado',
    descricao: 'Seu acesso à área do formando foi liberado.', data: data ?? undefined, destino: '/formando/painel',
  }]
  if (status === 'pendente') return [{
    id: 'conta:pendente:' + (data ?? ''), tipo: 'conta', titulo: 'Cadastro em análise',
    descricao: 'Aguarde a aprovação da administração.', data: data ?? undefined, destino: '/criar-conta',
  }]
  if (status === 'recusado') return [{
    id: 'conta:recusado:' + (data ?? ''), tipo: 'conta', titulo: 'Solicitação não aprovada',
    descricao: 'Consulte a situação do seu cadastro.', data: data ?? undefined, destino: '/criar-conta',
  }]
  return []
}

export function avisoQuantidade(tipo: 'admin' | 'pix', chave: string, quantidade: unknown, titulo: string, descricao: string, destino: string): NotificacaoCentral[] {
  if (typeof quantidade !== 'number' || !Number.isSafeInteger(quantidade) || quantidade <= 0) return []
  return [{ id: chave + ':' + quantidade, tipo, titulo, descricao: descricao.replace('{n}', String(quantidade)), destino }]
}

export type NotificacaoSeguidor = {id:string;criado_em:string;perfil_publico_id:string|null;nome:string|null;username:string|null;tipo?:'formando'|'administrador'|null}
export function notificacaoSeguidor(r:NotificacaoSeguidor):NotificacaoCentral {
 const nome=r.perfil_publico_id && r.nome ? r.nome + (r.username?' (@'+r.username+')':'') : null
 return {
   id:'social:seguidor:'+r.id,tipo:'social',titulo:'Novo seguidor',
   descricao:nome?nome+' começou a seguir seu perfil.':'Uma conta da Celevari começou a seguir seu perfil.',
   data:r.criado_em,destino:nome && r.perfil_publico_id?(r.tipo==='administrador'?'/equipe/':'/formandos/')+r.perfil_publico_id:undefined,
 }
}
