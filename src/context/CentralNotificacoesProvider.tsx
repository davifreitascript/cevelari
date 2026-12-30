import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { CentralNotificacoesContext } from './CentralNotificacoesContext'
import { historicoChangelog } from '../data/changelog'
import { consultarManutencao, type ConsultaManutencao } from '../lib/consultarManutencao'
import { avisoAtual, avisoQuantidade, cadastroNotificacao, chaveLeitura, lerIds, marcarIds, novidadesPublicas, notificacaoSeguidor, type NotificacaoSeguidor, type NotificacaoCentral } from '../lib/centralNotificacoes'
import { supabase } from '../lib/supabase'

const novidades = novidadesPublicas(historicoChangelog)
type Privadas = { escopo: string; lista: NotificacaoCentral[]; falha: boolean }

function lerStorage(chave: string) {
  try { return lerIds(localStorage.getItem(chave)) } catch { return [] }
}

export function CentralNotificacoesProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const { pathname } = useLocation()
  const uid = auth.session?.user.id ?? null
  const pronto = !auth.loading && !auth.adminLoading && !auth.formandoLoading && !auth.mfaLoading && !auth.mfaErro
  const admin = pronto && auth.isAdmin && auth.mfaVerificado
  const formando = pronto && auth.isFormando
  // A consulta de Pix exige AAL2; nenhuma mensagem bancária deve aparecer sem a verificação.
  const pix = formando && auth.mfaVerificado
  const conta = !!uid && pronto && !auth.isAdmin && (!auth.mfaConfigurado || auth.mfaVerificado)
  const social = formando && (!auth.mfaConfigurado || auth.mfaVerificado)
  const escopo = uid && pronto ? [uid, admin, formando, pix, conta, social].join(':') : ''
  const [privadas, setPrivadas] = useState<Privadas | null>(null)
  const [manutencao, setManutencao] = useState<ConsultaManutencao | null>(null)
  const [falhaManutencao, setFalhaManutencao] = useState(false)
  const [revisao, setRevisao] = useState(0)
  const atualizar = useCallback(() => setRevisao(n => n + 1), [])

  // Uma única consulta periódica alimenta o banner público e a central.
  useEffect(() => {
    let ativo = true
    let consultando = false
    async function consultar() {
      if (consultando || document.hidden) return
      consultando = true
      try {
        const dados = await consultarManutencao()
        if (ativo) { setManutencao(dados); setFalhaManutencao(false) }
      } catch {
        if (ativo) setFalhaManutencao(true)
      } finally { consultando = false }
    }
    void consultar()
    const timer = window.setInterval(consultar, 15000)
    window.addEventListener('focus', consultar)
    document.addEventListener('visibilitychange', consultar)
    return () => {
      ativo = false
      window.clearInterval(timer)
      window.removeEventListener('focus', consultar)
      document.removeEventListener('visibilitychange', consultar)
    }
  }, [revisao])

  useEffect(() => {
    if (!uid || !escopo || !(admin || conta || pix || social)) return
    let ativo = true
    let consultando = false
    const abortar = new AbortController()
    async function consultar() {
      if (consultando || document.hidden) return
      consultando = true
      // Apenas campos necessários, escopo do usuário e RLS existentes.
      const tarefas: PromiseLike<NotificacaoCentral[]>[] = []
      if (social) tarefas.push(supabase.rpc('notificacoes_social_unificadas',{p_admin:false}).abortSignal(abortar.signal).then(({data,error})=>{
        if(error) throw error
        if(!Array.isArray(data))throw new Error('Resposta inválida')
        return data.map((r:NotificacaoSeguidor)=>notificacaoSeguidor(r))
      }))
      if(admin) tarefas.push(supabase.rpc('notificacoes_social_unificadas',{p_admin:true}).abortSignal(abortar.signal).then(({data,error})=>{
        if(error) throw error
        if(!Array.isArray(data))throw new Error('Resposta inválida')
        return data.map((r:NotificacaoSeguidor)=>notificacaoSeguidor(r))
      }))
      if (conta) tarefas.push(supabase.from('solicitacoes_cadastro_formando')
        .select('status,solicitado_em,decidido_em').eq('auth_user_id', uid!).abortSignal(abortar.signal).maybeSingle()
        .then(({ data, error }) => {
          if (error) throw error
          return cadastroNotificacao(data?.status, data?.decidido_em ?? data?.solicitado_em ?? null, formando)
        }))
      if (admin) {
        tarefas.push(supabase.rpc('resumo_emails_manutencao').abortSignal(abortar.signal).then(({ data, error }) => {
          if (error) throw error
          if (!data) return []
          const falhas = Number(data.rejeitados || 0) + Number(data.indeterminados || 0) + Number(data.inelegiveis || 0)
          const atrasados = Number(data.pendentes || 0) > 0 && Date.now() - Date.parse(data.ultima_atividade) > 10 * 60 * 1000
          if (!falhas && !atrasados) return []
          return [{ id: 'admin:manutencao-email:' + data.id + ':' + falhas + ':' + Number(atrasados), tipo: 'admin', titulo: 'Avisos de manutenção precisam de atenção', descricao: falhas ? `${falhas} envio(s) rejeitado(s), incerto(s) ou com cadastro alterado.` : 'Há avisos aguardando processamento há mais de dez minutos.', data: data.criado_em, destino: '/admin/manutencao' } satisfies NotificacaoCentral]
        }))
        tarefas.push(supabase.rpc('notificacoes_comprovantes_pix_admin').abortSignal(abortar.signal).then(({ data, error }) => {
          if (error) throw error
          if (!Array.isArray(data)) throw new Error('Resposta inválida')
          return data.map((r: {id: string; criado_em: string}): NotificacaoCentral => ({
            id: 'admin:comprovante:' + r.id, tipo: 'pix', titulo: 'Novo comprovante Pix',
            descricao: 'Pagamento informado pelo convidado. Aguarda análise administrativa.',
            data: r.criado_em, destino: '/admin/pagamentos',
          }))
        }))
        tarefas.push(supabase.from('solicitacoes_cadastro_formando').select('id', { count: 'exact', head: true })
          .eq('status', 'pendente').abortSignal(abortar.signal).then(({ count, error }) => {
            if (error) throw error
            return avisoQuantidade('admin', 'admin:solicitacoes', count, 'Solicitações de cadastro', '{n} solicitação(ões) aguardando análise.', '/admin/solicitacoes-cadastro')
          }))
        tarefas.push(supabase.from('atendimentos').select('id', { count: 'exact', head: true })
          .eq('status', 'novo').abortSignal(abortar.signal).then(({ count, error }) => {
            if (error) throw error
            return avisoQuantidade('admin', 'admin:atendimentos', count, 'Novos atendimentos', '{n} atendimento(s) aguardando resposta.', '/admin/atendimentos')
          }))
      }
      if (pix) tarefas.push(supabase.rpc('notificacoes_pix_formando_confirmados').abortSignal(abortar.signal).then(({ data, error }) => {
        if (error) throw error
        if (!Array.isArray(data)) throw new Error('Resposta inválida')
        return data.map((r: {id:string; confirmado_em:string; valor_centavos:number}): NotificacaoCentral => ({
          id:'pix:confirmado:'+r.id, tipo:'pix', titulo:'Recebimento Pix registrado',
          descricao: new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(r.valor_centavos/100)+' · aprovação administrativa.',
          data:r.confirmado_em, destino:'/formando/presentes',
        }))
      }))
      try {
        const resultados = await Promise.allSettled(tarefas)
        if (ativo) setPrivadas({ escopo, lista: resultados.flatMap(r => r.status === 'fulfilled' ? r.value : []), falha: resultados.some(r => r.status === 'rejected') })
      } finally { consultando = false }
    }
    void consultar()
    const timer = window.setInterval(consultar, 60000)
    window.addEventListener('focus', consultar)
    document.addEventListener('visibilitychange', consultar)
    return () => {
      ativo = false; abortar.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', consultar)
      document.removeEventListener('visibilitychange', consultar)
    }
  }, [uid, escopo, admin, conta, pix, social, formando, pathname, revisao])

  const chave = chaveLeitura(uid)
  const [leitura, setLeitura] = useState<{ chave: string; ids: string[] }>(() => ({ chave, ids: lerStorage(chave) }))
  const lidas = leitura.chave === chave ? leitura.ids : lerStorage(chave)
  useEffect(() => {
    function sincronizar(e: StorageEvent) {
      if (e.key === chave || e.key === null) setLeitura({ chave, ids: lerStorage(chave) })
    }
    window.addEventListener('storage', sincronizar)
    return () => window.removeEventListener('storage', sincronizar)
  }, [chave])
  function marcar(ids: readonly string[]) {
    const novas = marcarIds(lidas, ids)
    setLeitura({ chave, ids: novas })
    try { localStorage.setItem(chave, JSON.stringify(novas)) } catch { /* Mantém estado local se armazenamento bloqueado. */ }
  }
  const atual = escopo && privadas?.escopo === escopo ? privadas : null
  const lista = [...avisoAtual(manutencao?.aviso), ...(atual?.lista ?? []), ...novidades]
  return <CentralNotificacoesContext.Provider value={{
    lista, lidas, marcar, atualizar, manutencao,
    carregando: !manutencao && !falhaManutencao || !!escopo && (admin || conta || pix || social) && !atual,
    falha: falhaManutencao || !!atual?.falha,
  }}>{children}</CentralNotificacoesContext.Provider>
}
