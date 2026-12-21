import { useCallback, useEffect, useRef, useState } from 'react'
import '../styles/painel-motion.css'
import { useNavigate } from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import { useAuth } from '../context/AuthContext'
import {
  Headset,
  Inbox,
  MessageCircle,
  CheckCircle2,
  Archive,
  Search,
  SearchX,
  RefreshCw,
  Mail,
  Save,
  ChevronRight,
  ChevronLeft,
  UserRound,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

type Status = 'novo' | 'em_atendimento' | 'resolvido' | 'arquivado'

type Notificacao = {
  atendimento_id: string
  status: 'pendente' | 'processando' | 'enviado' | 'falhou'
  tentativas: number
  enviado_em: string | null
  proxima_tentativa_em: string | null
  ultima_tentativa_em: string | null
  ultimo_erro: string | null
}

type SituacaoNotificacao = 'enviado' | 'pendente' | 'processando' | 'reenvio' | 'falha' | 'sem_notificacao'

const notificacaoLabels: Record<SituacaoNotificacao, string> = {
  enviado: 'Enviado',
  pendente: 'Pendente',
  processando: 'Processando',
  reenvio: 'Reenvio agendado',
  falha: 'Falha definitiva',
  sem_notificacao: 'Sem notificação',
}

const notificacaoClasses: Record<SituacaoNotificacao, string> = {
  enviado: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  pendente: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  processando: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  reenvio: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  falha: 'text-red-400 bg-red-500/10 border-red-500/20',
  sem_notificacao: 'text-gray-400 bg-gray-500/10 border-gray-500/20',
}

function situacaoNotificacao(n?: Notificacao): SituacaoNotificacao {
  if (!n) return 'sem_notificacao'
  if (n.status === 'falhou') {
    return n.proxima_tentativa_em && n.tentativas < 5 ? 'reenvio' : 'falha'
  }
  return n.status
}

interface Atendimento {
  id: string
  nome: string
  email: string
  assunto: string
  mensagem: string
  status: Status
  observacoes_internas: string | null
  criado_em: string
  atualizado_em: string
  resolvido_em: string | null
}

const assuntos: Record<string, string> = {
  duvidas_gerais: 'Dúvidas gerais',
  cadastro_acesso: 'Cadastro e acesso à conta',
  presentes_contribuicoes: 'Presentes e contribuições',
  pagamentos_reembolsos: 'Pagamentos e reembolsos',
  privacidade: 'Privacidade e proteção de dados',
  sugestoes: 'Sugestões e feedback',
  outros: 'Outros assuntos',
}

const statusLabels: Record<Status, string> = {
  novo: 'Novo',
  em_atendimento: 'Em atendimento',
  resolvido: 'Resolvido',
  arquivado: 'Arquivado',
}

const statusClasses: Record<Status, string> = {
  novo: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  em_atendimento: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  resolvido: 'text-green-400 bg-green-500/10 border-green-500/20',
  arquivado: 'text-gray-400 bg-gray-500/10 border-gray-500/20',
}

const campoClasse =
  'w-full min-w-0 rounded-lg border border-white/10 bg-[#131313] px-4 py-3 text-sm text-white outline-none transition focus:border-[#c5a46d] disabled:opacity-50'
const botao = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm text-gray-300 transition hover:border-[#c5a46d]/60 hover:text-[#c5a46d] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]'
const painel = 'rounded-xl border border-white/10 bg-[#1b1b1b]'
const porPagina = 10

function normalizar(valor: string) {
  return valor.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()
}

function formatarData(data: string) {
  return new Date(data).toLocaleString('pt-BR', { timeZone: 'America/Bahia' })
}

export default function AdminAtendimentos() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [erroLogout, setErroLogout] = useState('')

  async function handleLogout() {
    setErroLogout('')
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setErroLogout('Não foi possível encerrar a sessão.')
    }
  }

  const [atendimentos, setAtendimentos] = useState<Atendimento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroDetalhe, setErroDetalhe] = useState('')
  const [sucesso, setSucesso] = useState('')

  const [busca, setBusca] = useState('')
  const [pagina, setPagina] = useState(1)
  const [listaAberta, setListaAberta] = useState(false)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroAssunto, setFiltroAssunto] = useState('todos')
  const [filtroNotificacao, setFiltroNotificacao] = useState('todos')
  const [notificacoes, setNotificacoes] = useState<Record<string, Notificacao>>({})

  const [selecionado, setSelecionado] = useState<Atendimento | null>(null)
  const [novoStatus, setNovoStatus] = useState<Status>('novo')
  const [observacoes, setObservacoes] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const detalheAberto = selecionado !== null

  useEffect(() => {
    if (!detalheAberto) return
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [detalheAberto])

  const requisicao = useRef(0)
  const consultarAtendimentos = useCallback(() => {
    const atual = ++requisicao.current

    async function buscar() {
      const { data, error } = await supabase
        .from('atendimentos')
        .select(`
          id,
          nome,
          email,
          assunto,
          mensagem,
          status,
          observacoes_internas,
          criado_em,
          atualizado_em,
          resolvido_em
        `)
        .order('criado_em', { ascending: false })
        .order('id', { ascending: false })
        .limit(500)

      if (atual !== requisicao.current) return null
      if (error) throw error

      const lista = data ?? []
      const mapa: Record<string, Notificacao> = {}

      // Consulta apenas as notificações dos atendimentos carregados.
      for (let i = 0; i < lista.length; i += 100) {
        const ids = lista.slice(i, i + 100).map((a) => a.id)
        const { data: registros, error: erroNotificacoes } = await supabase
          .from('atendimento_notificacoes')
          .select('atendimento_id,status,tentativas,enviado_em,proxima_tentativa_em,ultima_tentativa_em,ultimo_erro')
          .eq('tipo', 'novo_atendimento')
          .in('atendimento_id', ids)

        if (atual !== requisicao.current) return null
        if (erroNotificacoes) throw erroNotificacoes
        for (const registro of registros ?? []) {
          mapa[registro.atendimento_id] = registro as Notificacao
        }
      }

      return { mapa, lista }
    }

    return buscar().then(resultado => {
      if (atual === requisicao.current && resultado) {
        setNotificacoes(resultado.mapa)
        setAtendimentos(resultado.lista)
      }
    }).catch(() => {
      if (atual === requisicao.current) setErro('Não foi possível carregar os atendimentos.')
    }).finally(() => {
      if (atual === requisicao.current) setCarregando(false)
    })
  }, [])

  async function carregarAtendimentos() {
    setCarregando(true)
    setPagina(1)
    setErro('')
    await consultarAtendimentos()
  }

  useEffect(() => {
    void consultarAtendimentos()
    return () => { requisicao.current += 1 }
  }, [consultarAtendimentos])

  function abrirAtendimento(atendimento: Atendimento) {
    setSelecionado(atendimento)
    setNovoStatus(atendimento.status)
    setObservacoes(atendimento.observacoes_internas ?? '')
    setErroDetalhe('')
    setSucesso('')
  }

  function fecharAtendimento() {
    if (salvando) return

    dialogRef.current?.close()
    setSelecionado(null)
    setErroDetalhe('')
    setSucesso('')
  }

  async function salvarAtendimento() {
    if (!selecionado || salvando) return

    setSalvando(true)
    setErroDetalhe('')
    setSucesso('')

    try {
      const { data, error } = await supabase
        .from('atendimentos')
        .update({
          status: novoStatus,
          observacoes_internas: observacoes.trim() || null,
        })
        .eq('id', selecionado.id)
        .eq('atualizado_em', selecionado.atualizado_em)
        .select()
        .maybeSingle()

      if (error) throw error

      if (!data) {
        setErroDetalhe(
          'Este atendimento foi alterado ou está indisponível. Feche os detalhes e atualize a lista.'
        )
        return
      }

      setAtendimentos((anteriores) =>
        anteriores.map((item) =>
          item.id === data.id ? data : item
        )
      )

      setSelecionado(data)
      setSucesso('Alterações salvas com sucesso.')
    } catch {
      setErroDetalhe('Não foi possível salvar as alterações.')
    } finally {
      setSalvando(false)
    }
  }

  function gerarLinkResposta(atendimento: Atendimento) {
    const assunto = encodeURIComponent(
      `Celevari | ${assuntos[atendimento.assunto] ?? 'Atendimento'}`
    )

    const corpo = encodeURIComponent(
      `Olá, ${atendimento.nome}!\n\n` +
      `Sobre sua solicitação de atendimento:\n\n\n\n` +
      `Protocolo: ${atendimento.id}\n\n` +
      `Atenciosamente,\nEquipe Celevari`
    )

    return `mailto:${encodeURIComponent(atendimento.email)}?subject=${assunto}&body=${corpo}`
  }

  const indicadores = [
    {
      titulo: 'Novos',
      status: 'novo',
      icone: Inbox,
      cor: 'text-[#c5a46d]',
    },
    {
      titulo: 'Em atendimento',
      status: 'em_atendimento',
      icone: MessageCircle,
      cor: 'text-[#c5a46d]',
    },
    {
      titulo: 'Resolvidos',
      status: 'resolvido',
      icone: CheckCircle2,
      cor: 'text-[#c5a46d]',
    },
    {
      titulo: 'Arquivados',
      status: 'arquivado',
      icone: Archive,
      cor: 'text-gray-400',
    },
  ]

  const atendimentosFiltrados = atendimentos.filter((item) => {
    const termo = normalizar(busca)

    const correspondeBusca =
      !termo ||
      normalizar(item.nome).includes(termo) ||
      normalizar(item.email).includes(termo) ||
      normalizar(item.id).includes(termo)

    const correspondeStatus =
      filtroStatus === 'todos' ||
      item.status === filtroStatus

    const correspondeAssunto =
      filtroAssunto === 'todos' ||
      item.assunto === filtroAssunto

    return (
      correspondeBusca &&
      correspondeStatus &&
      correspondeAssunto &&
      (filtroNotificacao === 'todos' ||
        situacaoNotificacao(notificacoes[item.id]) === filtroNotificacao)
    )
  })

  const notificacaoSelecionada = selecionado ? notificacoes[selecionado.id] : undefined

  const totalPaginas = Math.max(1, Math.ceil(atendimentosFiltrados.length / porPagina))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const visiveis = atendimentosFiltrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina)
  const filtrosAtivos = busca.trim() !== '' || filtroStatus !== 'todos' || filtroAssunto !== 'todos' || filtroNotificacao !== 'todos'

  function limparFiltros() {
    setBusca('')
    setFiltroStatus('todos')
    setFiltroAssunto('todos')
    setFiltroNotificacao('todos')
    setPagina(1)
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={handleLogout} />
      <main className="cv-painel flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
        <div className="mx-auto max-w-[1600px] space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Central de atendimento</h1>
              <p className="mt-2 text-sm text-gray-400">Gerencie as solicitações recebidas pela plataforma.</p>
            </div>
            <button type="button" onClick={carregarAtendimentos} disabled={carregando || salvando} data-refresh="" aria-label="Atualizar atendimentos" className={botao}>
              <RefreshCw size={16} aria-hidden="true" className={carregando ? 'motion-safe:animate-spin' : ''} />
              {carregando ? 'Atualizando...' : 'Atualizar'}
            </button>
          </header>
          {erroLogout && <p role="alert" className="rounded-lg border border-red-400/20 p-3 text-sm text-red-400">{erroLogout}</p>}

          <section aria-label="Indicadores de atendimento" aria-busy={carregando} className="cv-metric-grid">
            {indicadores.map(({ titulo, status, icone: Icon, cor }) => (
              <button key={status} type="button" aria-pressed={filtroStatus === status} disabled={carregando || !!erro}
                onClick={() => { setFiltroStatus(filtroStatus === status ? 'todos' : status); setPagina(1); setListaAberta(true) }}
                className="cv-metric-cell transition-colors">
                <Icon size={22} strokeWidth={1.7} className={cor + ' max-md:absolute max-md:right-3 max-md:bottom-4 max-md:size-4'} aria-hidden="true" />
                <p className="text-xs leading-4 text-stone-300 md:mt-4 md:text-sm">{titulo}</p>
                <div className="mt-1 flex min-h-7 items-center pr-5 md:min-h-9 md:pr-0">
                  {carregando ? <div className="h-8 w-16 rounded-md bg-white/10 motion-safe:animate-pulse" /> :
                    <p className="text-2xl leading-7 font-semibold tabular-nums tracking-tight md:text-3xl">{erro ? '—' : atendimentos.filter(a => a.status === status).length}</p>}
                </div>
              </button>
            ))}
          </section>

          <details className="cv-notificacoes cv-disclosure">
            <summary className="cursor-pointer rounded-xl border border-white/10 bg-[#191919] px-4 py-3 text-sm text-stone-300">Notificações por e-mail{filtroNotificacao !== 'todos' && ' · filtro ativo'}</summary>
          <section aria-labelledby="titulo-notificacoes" aria-busy={carregando} className={painel + ' p-4 sm:p-5'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="titulo-notificacoes" className="flex items-center gap-2 text-lg font-semibold">
                <Mail size={19} className="text-[#c5a46d]" aria-hidden="true" /> Notificações administrativas
              </h2>
              <span className="text-xs text-gray-400">Até 500 atendimentos recentes</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-6">
              {(Object.keys(notificacaoLabels) as SituacaoNotificacao[]).map(situacao => (
                <button key={situacao} type="button" aria-pressed={filtroNotificacao === situacao} disabled={carregando || !!erro}
                  onClick={() => { setFiltroNotificacao(filtroNotificacao === situacao ? 'todos' : situacao); setPagina(1); setListaAberta(true) }}
                  className={'min-w-0 rounded-lg border border-white/10 bg-[#171717] px-3 py-3 text-left transition hover:border-[#c5a46d]/60 focus-visible:outline-2 focus-visible:outline-[#c5a46d] disabled:cursor-not-allowed ' + (filtroNotificacao === situacao ? '!border-[#c5a46d]' : '')}>
                  <p className={'flex flex-wrap items-center gap-1.5 text-xs ' + notificacaoClasses[situacao].split(' ')[0]}>
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />{notificacaoLabels[situacao]}
                  </p>
                  {carregando ? <div className="mt-2 h-6 w-10 rounded bg-white/10 motion-safe:animate-pulse" /> :
                    <p className="mt-2 text-2xl font-semibold tabular-nums">{erro ? '—' : atendimentos.filter(a => situacaoNotificacao(notificacoes[a.id]) === situacao).length}</p>}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-gray-400">Enviado indica aceitação pelo provedor, não confirmação de entrega.</p>
          </section></details>
          {erro && !listaAberta && <p role="alert" className="rounded-lg border border-red-400/30 px-4 py-3 text-sm text-red-400">{erro}</p>}
          <details className="cv-disclosure" open={listaAberta} onToggle={event => setListaAberta(event.currentTarget.open)}>
            <summary id="titulo-lista" className="cursor-pointer rounded-xl border border-white/10 bg-[#191919] px-4 py-3 text-sm text-stone-300">Atendimentos{filtrosAtivos && ' · filtro ativo'}</summary>
          <section aria-labelledby="titulo-lista" aria-busy={carregando} className={painel + ' overflow-hidden'}>
            <div className="p-4 sm:p-5">
              {filtrosAtivos && <div className="mb-3 flex justify-end"><button type="button" onClick={limparFiltros} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-[#c5a46d] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[#c5a46d]"><X size={14} aria-hidden="true" /> Limpar filtros</button></div>}
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(200px,1.3fr)_repeat(3,minmax(130px,1fr))]">
                <div className="relative min-w-0">
                  <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input type="search" aria-label="Pesquisar atendimento" placeholder="Nome, e-mail ou protocolo" value={busca}
                    onChange={e => { setBusca(e.target.value); setPagina(1) }} className={campoClasse + ' pl-10'} />
                </div>
                <select aria-label="Filtrar por status" value={filtroStatus} onChange={e => { setFiltroStatus(e.target.value); setPagina(1) }} className={campoClasse}>
                  <option value="todos">Todos os status</option>
                  {Object.entries(statusLabels).map(([valor, titulo]) => <option key={valor} value={valor}>{titulo}</option>)}
                </select>
                <select aria-label="Filtrar por assunto" value={filtroAssunto} onChange={e => { setFiltroAssunto(e.target.value); setPagina(1) }} className={campoClasse}>
                  <option value="todos">Todos os assuntos</option>
                  {Object.entries(assuntos).map(([valor, titulo]) => <option key={valor} value={valor}>{titulo}</option>)}
                </select>
                <select aria-label="Filtrar por notificação" value={filtroNotificacao} onChange={e => { setFiltroNotificacao(e.target.value); setPagina(1) }} className={campoClasse}>
                  <option value="todos">Todas as notificações</option>
                  {Object.entries(notificacaoLabels).map(([valor, titulo]) => <option key={valor} value={valor}>{titulo}</option>)}
                </select>
              </div>
              {!carregando && !erro && atendimentos.length === 500 && <p className="mt-3 text-xs text-amber-400">Exibindo os 500 registros mais recentes; a pesquisa está limitada a eles.</p>}
            </div>

            {carregando ? <div role="status" className="space-y-4 border-t border-white/10 p-5">
              <span className="sr-only">Carregando atendimentos</span>
              {[0, 1, 2, 3].map(i => <div key={i} className="flex items-center gap-4 motion-safe:animate-pulse">
                <div className="h-10 w-10 shrink-0 rounded-full bg-white/10" /><div className="flex-1"><div className="h-4 w-1/2 rounded bg-white/10" /><div className="mt-2 h-3 w-1/3 rounded bg-white/10" /></div><div className="h-6 w-20 rounded bg-white/10" />
              </div>)}
            </div> : erro ? <div role="alert" className="border-t border-white/10 px-4 py-12 text-center text-sm text-red-400">{erro}</div> :
              visiveis.length === 0 ? <div className="flex flex-col items-center gap-3 border-t border-white/10 p-8 text-center">
                {atendimentos.length === 0 ? <Headset size={32} strokeWidth={1.5} className="text-[#c5a46d]" aria-hidden="true" /> : <SearchX size={32} strokeWidth={1.5} className="text-[#c5a46d]" aria-hidden="true" />}
                <p className="font-medium">{atendimentos.length === 0 ? 'Nenhum atendimento recebido' : 'Nenhum atendimento encontrado'}</p>
                {filtrosAtivos && <button type="button" onClick={limparFiltros} className={botao}>Limpar filtros</button>}
              </div> : <>
                <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_145px_134px_152px_22px] gap-3 border-y border-white/10 bg-white/[0.025] px-5 py-3 text-xs font-medium text-gray-400 2xl:grid">
                  <span>Solicitante</span><span>Assunto</span><span>Recebido em</span><span>Status</span><span>Notificação</span><span />
                </div>
                <ul className="divide-y divide-white/10 border-t border-white/10 2xl:border-t-0">
                  {visiveis.map(item => <li key={item.id}>
                    <button type="button" onClick={() => abrirAtendimento(item)} aria-label={'Abrir atendimento de ' + item.nome + ' — ' + item.id}
                      className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 text-left transition hover:bg-white/[0.035] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#c5a46d] sm:px-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_145px_134px_152px_22px]">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserRound size={21} strokeWidth={1.6} className="shrink-0 text-[#c5a46d]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium">{item.nome}</p>
                          <p className="mt-1 break-words text-xs text-gray-400 2xl:hidden">{assuntos[item.assunto] ?? item.assunto}</p>
                          <time dateTime={item.criado_em} className="mt-1 block text-xs text-gray-400 2xl:hidden">{formatarData(item.criado_em)}</time>
                        </div>
                      </div>
                      <p className="hidden break-words text-sm text-gray-300 2xl:block">{assuntos[item.assunto] ?? item.assunto}</p>
                      <time dateTime={item.criado_em} className="hidden text-xs text-gray-400 2xl:block">{formatarData(item.criado_em)}</time>
                      <span className={'w-fit max-w-[130px] rounded-full border px-2.5 py-1 text-center text-xs font-medium ' + statusClasses[item.status]}>{statusLabels[item.status]}</span>
                      <div className="col-span-2 flex items-center justify-between gap-2 pl-8 2xl:col-span-1 2xl:pl-0">
                        <span className={'inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ' + notificacaoClasses[situacaoNotificacao(notificacoes[item.id])]}>
                          <Mail size={12} aria-hidden="true" />{notificacaoLabels[situacaoNotificacao(notificacoes[item.id])]}
                        </span>
                        <ChevronRight size={17} className="shrink-0 text-gray-400 2xl:hidden" aria-hidden="true" />
                      </div>
                      <ChevronRight size={17} className="hidden shrink-0 text-gray-400 2xl:block" aria-hidden="true" />
                    </button>
                  </li>)}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4 sm:px-5">
                  <p className="text-xs text-gray-400" aria-live="polite">{(paginaAtual - 1) * porPagina + 1}–{Math.min(paginaAtual * porPagina, atendimentosFiltrados.length)} de {atendimentosFiltrados.length} atendimentos</p>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label="Página anterior" disabled={paginaAtual <= 1} onClick={() => setPagina(paginaAtual - 1)} className={botao + ' !p-2'}><ChevronLeft size={18} /></button>
                    <span className="text-xs text-gray-400 tabular-nums">{paginaAtual} / {totalPaginas}</span>
                    <button type="button" aria-label="Próxima página" disabled={paginaAtual >= totalPaginas} onClick={() => setPagina(paginaAtual + 1)} className={botao + ' !p-2'}><ChevronRight size={18} /></button>
                  </div>
                </div>
              </>}
          </section></details>
        </div>
      </main>
      {/* Detalhes do atendimento */}
      {selecionado && (

        <dialog
          ref={dialogRef}
          aria-labelledby="titulo-atendimento"
          onCancel={event => { event.preventDefault(); fecharAtendimento() }}
          className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#1b1b1b] p-0 text-white shadow-2xl backdrop:bg-black/80 backdrop:backdrop-blur-sm"
        >
          <section className="p-5 sm:p-8">

            <div className="mb-6 flex items-start justify-between gap-4">

              <div>
                <p className="text-xs uppercase tracking-widest text-[#c5a46d]">
                  Detalhes do atendimento
                </p>

                <h2 id="titulo-atendimento" className="mt-3 break-words text-2xl font-semibold tracking-tight">
                  {selecionado.nome}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Fechar atendimento"
                disabled={salvando}
                onClick={fecharAtendimento}
                className="rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]"
              >
                <X size={24} />
              </button>

            </div>

            <div className="space-y-5">

              <div>
                <p className="text-xs text-gray-500">Protocolo</p>
                <p className="mt-1 break-all font-mono text-xs text-gray-300">
                  {selecionado.id}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">

                <div>
                  <p className="text-xs text-gray-500">E-mail</p>
                  <p className="mt-1 break-all text-sm">
                    {selecionado.email}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-gray-500">Recebido em</p>
                  <p className="mt-1 text-sm">
                    {formatarData(selecionado.criado_em)}
                  </p>
                </div>

              </div>

              <div>
                <p className="text-xs text-gray-500">Assunto</p>
                <p className="mt-1 text-sm">
                  {assuntos[selecionado.assunto] ?? selecionado.assunto}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs text-gray-500">Mensagem recebida</p>

                <div className="whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-[#111111] p-4 text-sm leading-relaxed text-gray-300">
                  {selecionado.mensagem}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#131313] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    <Mail size={16} className="text-[#c5a46d]" />
                    Notificação administrativa
                  </h3>
                  <span className={`rounded-full border px-2.5 py-1 text-xs ${notificacaoClasses[situacaoNotificacao(notificacaoSelecionada)]}`}>
                    {notificacaoLabels[situacaoNotificacao(notificacaoSelecionada)]}
                  </span>
                </div>
                {notificacaoSelecionada ? (
                  <div className="mt-4 space-y-3 text-sm text-gray-300">
                    <p>Tentativas: {notificacaoSelecionada.tentativas} de 5</p>
                    <p>Última tentativa: {notificacaoSelecionada.ultima_tentativa_em ? formatarData(notificacaoSelecionada.ultima_tentativa_em) : '—'}</p>
                    <p>Aceito pelo Resend em: {notificacaoSelecionada.enviado_em ? formatarData(notificacaoSelecionada.enviado_em) : '—'}</p>
                    <p>Próxima tentativa prevista: {notificacaoSelecionada.proxima_tentativa_em && ['pendente', 'reenvio'].includes(situacaoNotificacao(notificacaoSelecionada)) ? formatarData(notificacaoSelecionada.proxima_tentativa_em) : '—'}</p>
                    {notificacaoSelecionada.ultimo_erro && (
                      <p className="break-words text-xs text-red-400">Último erro: {notificacaoSelecionada.ultimo_erro}</p>
                    )}
                    {situacaoNotificacao(notificacaoSelecionada) === 'falha' && (
                      <p className="text-xs text-amber-400">Reenvios automáticos encerrados. Verifique o atendimento e o histórico no Resend.</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-gray-400">Não existe notificação associada a este atendimento.</p>
                )}
                <p className="mt-4 text-xs text-gray-400">Dados da última atualização da lista. Monitoramento somente para leitura.</p>
              </div>

              <a
                href={gerarLinkResposta(selecionado)}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#c5a46d]/40 px-4 py-3 text-sm text-[#c5a46d] hover:bg-[#c5a46d]/10"
              >
                <Mail size={16} />
                Responder por e-mail
              </a>

              <div className="border-t border-white/10 pt-5">

                <label
                  htmlFor="atendimento-status"
                  className="mb-2 block text-sm text-gray-400"
                >
                  Status do atendimento
                </label>

                <select
                  id="atendimento-status"
                  value={novoStatus}
                  disabled={salvando}
                  onChange={(e) =>
                    setNovoStatus(e.target.value as Status)
                  }
                  className={campoClasse}
                >
                  {Object.entries(statusLabels).map(([valor, titulo]) => (
                    <option key={valor} value={valor}>
                      {titulo}
                    </option>
                  ))}
                </select>

              </div>

              <div>

                <label
                  htmlFor="atendimento-observacoes"
                  className="mb-2 block text-sm text-gray-400"
                >
                  Observações internas
                </label>

                <textarea
                  id="atendimento-observacoes"
                  rows={4}
                  maxLength={5000}
                  disabled={salvando}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Registre informações sobre o atendimento..."
                  className={`${campoClasse} resize-y`}
                />

                <p className="mt-2 text-xs text-gray-500">
                  Visíveis apenas para a administração.
                </p>

              </div>

              {erroDetalhe && (
                <p role="alert" className="text-sm text-red-400">
                  {erroDetalhe}
                </p>
              )}

              {sucesso && (
                <p role="status" className="text-sm text-green-400">
                  {sucesso}
                </p>
              )}

              <button
                type="button"
                disabled={
                  salvando ||
                  (
                    novoStatus === selecionado.status &&
                    observacoes.trim() ===
                      (selecionado.observacoes_internas ?? '')
                  )
                }
                onClick={salvarAtendimento}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#c5a46d] px-6 py-4 text-sm font-medium text-[#111111] hover:bg-[#d6b982] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save size={17} />
                {salvando ? 'Salvando...' : 'Salvar alterações'}
              </button>

            </div>

          </section>

        </dialog>

      )}

    </div>
  )
}