import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PainelSidebar from '../components/PainelSidebar'
import EmptyState from '../components/EmptyState'
import AdminBreadcrumb from '../components/admin/AdminBreadcrumb'
import { useAuth } from '../context/AuthContext'
import {
  Headset,
  Inbox,
  Clock,
  CheckCircle2,
  Archive,
  Search,
  SearchX,
  RefreshCw,
  Mail,
  Save,
  ChevronRight,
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
  enviado: 'text-green-400 bg-green-500/10 border-green-500/20',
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
  'w-full border border-[#c5a46d]/20 bg-[#111111] px-4 py-3 text-sm text-white outline-none focus:border-[#c5a46d]'

function formatarData(data: string) {
  return new Date(data).toLocaleString('pt-BR')
}

export default function AdminAtendimentos() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [erroLogout, setErroLogout] = useState('')

  async function handleLogout() {
    setErroLogout('')
    try {
      await signOut()
      navigate('/admin/login', { replace: true })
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
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroAssunto, setFiltroAssunto] = useState('todos')
  const [filtroNotificacao, setFiltroNotificacao] = useState('todos')
  const [notificacoes, setNotificacoes] = useState<Record<string, Notificacao>>({})

  const [selecionado, setSelecionado] = useState<Atendimento | null>(null)
  const [novoStatus, setNovoStatus] = useState<Status>('novo')
  const [observacoes, setObservacoes] = useState('')

  async function carregarAtendimentos() {
    setCarregando(true)
    setErro('')

    try {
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
        .limit(500)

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

        if (erroNotificacoes) throw erroNotificacoes
        for (const registro of registros ?? []) {
          mapa[registro.atendimento_id] = registro as Notificacao
        }
      }

      setNotificacoes(mapa)
      setAtendimentos(lista)
    } catch {
      setErro('Não foi possível carregar os atendimentos.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregarAtendimentos()
  }, [])

  function abrirAtendimento(atendimento: Atendimento) {
    setSelecionado(atendimento)
    setNovoStatus(atendimento.status)
    setObservacoes(atendimento.observacoes_internas ?? '')
    setErroDetalhe('')
    setSucesso('')
  }

  function fecharAtendimento() {
    if (salvando) return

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
      cor: 'text-blue-400',
    },
    {
      titulo: 'Em atendimento',
      status: 'em_atendimento',
      icone: Clock,
      cor: 'text-amber-400',
    },
    {
      titulo: 'Resolvidos',
      status: 'resolvido',
      icone: CheckCircle2,
      cor: 'text-green-400',
    },
    {
      titulo: 'Arquivados',
      status: 'arquivado',
      icone: Archive,
      cor: 'text-gray-400',
    },
  ]

  const atendimentosFiltrados = atendimentos.filter((item) => {
    const termo = busca.trim().toLowerCase()

    const correspondeBusca =
      !termo ||
      item.nome.toLowerCase().includes(termo) ||
      item.email.toLowerCase().includes(termo) ||
      item.id.toLowerCase().includes(termo)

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

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={handleLogout} />

      <main className="flex-1 min-w-0 p-4 sm:p-8 lg:p-10">
        {erroLogout && <p role="alert" className="mb-5 text-sm text-red-400">{erroLogout}</p>}

        {/* Cabeçalho */}
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">

          <div>
            <div className="mb-3">
              <AdminBreadcrumb />
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl">
              Central de atendimento
            </h1>

            <p className="mt-3 text-sm text-gray-400">
              Gerencie as solicitações recebidas pela plataforma.
            </p>
          </div>

          <Headset
            size={42}
            strokeWidth={1.3}
            className="hidden text-[#c5a46d] sm:block"
          />

        </header>

        {/* Indicadores */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">

          {indicadores.map((item) => (
            <button
              type="button"
              key={item.status}
              onClick={() =>
                setFiltroStatus(
                  filtroStatus === item.status
                    ? 'todos'
                    : item.status
                )
              }
              className={`border bg-[#181818] p-4 text-left transition hover:border-[#c5a46d] sm:p-6 ${
                filtroStatus === item.status
                  ? 'border-[#c5a46d]'
                  : 'border-[#c5a46d]/20'
              }`}
            >

              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-400 sm:text-sm">
                  {item.titulo}
                </p>

                <item.icone size={19} className={item.cor} />
              </div>

              <p className={`mt-4 font-serif text-3xl ${item.cor}`}>
                {carregando
                  ? '...'
                  : erro
                    ? '—'
                    : atendimentos.filter(
                        (a) => a.status === item.status
                      ).length}
              </p>

            </button>
          ))}

        </section>

        {/* Monitoramento de notificações */}
        <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-4 sm:p-6">
          <div className="flex items-center gap-3">
            <Mail size={20} className="text-[#c5a46d]" />
            <h2 className="font-serif text-xl">Notificações administrativas</h2>
          </div>
          <p className="mt-2 text-xs text-gray-400">
            Situação dos e-mails dos atendimentos carregados (até 500). Enviado significa aceito pelo provedor, não confirmação de entrega.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
            {(Object.keys(notificacaoLabels) as SituacaoNotificacao[]).map((situacao) => (
              <button
                key={situacao}
                type="button"
                aria-pressed={filtroNotificacao === situacao}
                onClick={() => setFiltroNotificacao(filtroNotificacao === situacao ? 'todos' : situacao)}
                className={`border p-3 text-left transition hover:border-[#c5a46d] ${notificacaoClasses[situacao]} ${filtroNotificacao === situacao ? 'ring-1 ring-[#c5a46d]' : ''}`}
              >
                <p className="text-xs">{notificacaoLabels[situacao]}</p>
                <p className="mt-3 font-serif text-2xl">
                  {carregando ? '...' : erro ? '—' : atendimentos.filter((a) => situacaoNotificacao(notificacoes[a.id]) === situacao).length}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Pesquisa e filtros */}
        <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-4 sm:p-6">

          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(160px,1fr)_repeat(3,minmax(130px,1fr))_auto]">

            <div className="relative">
              <Search
                size={17}
                className="absolute left-4 top-4 text-gray-500"
              />

              <input
                type="search"
                aria-label="Pesquisar atendimento"
                placeholder="Nome, e-mail ou protocolo"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className={`${campoClasse} pl-11`}
              />
            </div>

            <select
              aria-label="Filtrar por status"
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className={campoClasse}
            >
              <option value="todos">Todos os status</option>

              {Object.entries(statusLabels).map(([valor, titulo]) => (
                <option key={valor} value={valor}>
                  {titulo}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por assunto"
              value={filtroAssunto}
              onChange={(e) => setFiltroAssunto(e.target.value)}
              className={campoClasse}
            >
              <option value="todos">Todos os assuntos</option>

              {Object.entries(assuntos).map(([valor, titulo]) => (
                <option key={valor} value={valor}>
                  {titulo}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por notificação"
              value={filtroNotificacao}
              onChange={(e) => setFiltroNotificacao(e.target.value)}
              className={campoClasse}
            >
              <option value="todos">Todas as notificações</option>
              {Object.entries(notificacaoLabels).map(([valor, titulo]) => (
                <option key={valor} value={valor}>{titulo}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={carregarAtendimentos}
              disabled={carregando || salvando}
              className="flex items-center justify-center gap-2 border border-[#c5a46d]/40 px-4 py-3 text-sm text-[#c5a46d] hover:bg-[#c5a46d]/10 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={carregando ? 'animate-spin' : ''}
              />
              Atualizar
            </button>

          </div>

          <p className="mt-5 text-xs text-gray-500">
            {carregando
              ? 'Carregando resultados...'
              : erro
                ? 'Resultados indisponíveis'
                : `${atendimentosFiltrados.length} atendimento(s) encontrado(s)`}
          </p>

          {!carregando && !erro && atendimentos.length === 500 && (
            <p className="mt-2 text-xs text-amber-400">
              Exibindo os 500 registros mais recentes.
            </p>
          )}

          {/* Lista */}
          <div className="mt-5">

            {carregando ? (

              <p className="py-12 text-center text-sm text-gray-400">
                Carregando atendimentos...
              </p>

            ) : erro ? (

              <p role="alert" className="py-8 text-center text-sm text-red-400">
                {erro}
              </p>

            ) : atendimentosFiltrados.length === 0 ? (

              atendimentos.length === 0 ? (
                <EmptyState
                  icon={Headset}
                  tema="escuro"
                  titulo="Tudo em dia por aqui"
                  descricao="Ainda não há solicitações de atendimento. As novas mensagens recebidas aparecerão aqui."
                />
              ) : (
                <EmptyState
                  icon={SearchX}
                  tema="escuro"
                  titulo="Nenhum atendimento encontrado"
                  descricao="Não encontramos atendimentos correspondentes aos filtros selecionados nos registros carregados."
                  acao={{
                    texto: 'Limpar filtros',
                    onClick: () => {
                      setBusca('')
                      setFiltroStatus('todos')
                      setFiltroAssunto('todos')
                      setFiltroNotificacao('todos')
                    },
                  }}
                />
              )

            ) : (

              <div className="divide-y divide-white/5">

                {atendimentosFiltrados.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => abrirAtendimento(item)}
                    className="flex w-full items-center gap-3 px-2 py-5 text-left transition hover:bg-white/5 sm:gap-4 sm:px-4"
                  >

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#c5a46d]/10 text-sm text-[#c5a46d]">
                      {item.nome.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.nome}
                      </p>

                      <p className="mt-1 truncate text-xs text-gray-400">
                        {assuntos[item.assunto] ?? item.assunto}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {formatarData(item.criado_em)}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className={`border px-2 py-1 text-[10px] sm:px-3 sm:text-xs ${statusClasses[item.status]}`}>
                        {statusLabels[item.status]}
                      </span>
                      <span className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] sm:text-xs ${notificacaoClasses[situacaoNotificacao(notificacoes[item.id])]}`}>
                        <Mail size={12} />
                        {notificacaoLabels[situacaoNotificacao(notificacoes[item.id])]}
                      </span>
                    </div>

                    <ChevronRight
                      size={17}
                      className="hidden shrink-0 text-gray-500 sm:block"
                    />

                  </button>
                ))}

              </div>

            )}

          </div>

        </section>

      </main>

      {/* Detalhes do atendimento */}
      {selecionado && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-atendimento"
            className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto border border-[#c5a46d]/30 bg-[#181818] p-5 sm:p-8"
          >

            <div className="mb-6 flex items-start justify-between gap-4">

              <div>
                <p className="text-xs uppercase tracking-widest text-[#c5a46d]">
                  Detalhes do atendimento
                </p>

                <h2 id="titulo-atendimento" className="mt-3 break-words font-serif text-2xl">
                  {selecionado.nome}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Fechar atendimento"
                disabled={salvando}
                onClick={fecharAtendimento}
                className="text-gray-400 hover:text-white disabled:opacity-50"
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

                <div className="whitespace-pre-wrap break-words border border-white/10 bg-[#111111] p-4 text-sm leading-relaxed text-gray-300">
                  {selecionado.mensagem}
                </div>
              </div>

              <div className="border border-[#c5a46d]/20 bg-[#111111] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-medium">
                    <Mail size={16} className="text-[#c5a46d]" />
                    Notificação administrativa
                  </h3>
                  <span className={`border px-2 py-1 text-xs ${notificacaoClasses[situacaoNotificacao(notificacaoSelecionada)]}`}>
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
                <p className="mt-4 text-xs text-gray-500">Dados da última atualização da lista. Monitoramento somente para leitura.</p>
              </div>

              <a
                href={gerarLinkResposta(selecionado)}
                className="flex items-center justify-center gap-2 border border-[#c5a46d]/40 px-4 py-3 text-sm text-[#c5a46d] hover:bg-[#c5a46d]/10"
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
                className="flex w-full items-center justify-center gap-2 bg-[#c5a46d] px-6 py-4 text-sm font-medium text-[#111111] hover:bg-[#d6b982] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save size={17} />
                {salvando ? 'Salvando...' : 'Salvar alterações'}
              </button>

            </div>

          </section>

        </div>

      )}

    </div>
  )
}