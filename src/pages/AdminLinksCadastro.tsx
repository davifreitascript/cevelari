import { fecharDialogo } from '../lib/fecharDialogo'
import NumeroPainel from '../components/NumeroPainel'
import '../styles/painel-motion.css'
import { Link2, CheckCircle2, Link2Off, Plus, RefreshCw, Copy, Check, Trash2, ChevronLeft, ChevronRight, X, AlertTriangle, SearchX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'

interface LinkCadastro {
  id: string
  created_at: string
  expira_em: string
  usado_em: string | null
}

type StatusLink = 'disponivel' | 'utilizado' | 'expirado'
type Filtro = 'todos' | StatusLink
type LinkGerado = { url: string; id: string | null; expiraEm: string | null }

const statusLabels: Record<StatusLink, string> = {
  disponivel: 'Disponível', utilizado: 'Utilizado', expirado: 'Expirado',
}
const statusClasses: Record<StatusLink, string> = {
  disponivel: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/5',
  utilizado: 'text-blue-400 border-blue-400/20 bg-blue-400/5',
  expirado: 'text-gray-400 border-white/10',
}
const limite = 20
const porPagina = 10
const painel = 'rounded-xl border border-white/10 bg-[#1b1b1b]'
const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#c5a46d] px-4 py-2.5 text-sm font-semibold text-[#111111] transition hover:bg-[#d6b982] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a46d]'
const secondary = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm text-gray-300 transition hover:border-[#c5a46d]/60 hover:text-[#c5a46d] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]'
const danger = 'inline-flex items-center justify-center gap-2 rounded-lg border border-red-400/25 px-3 py-2 text-sm text-red-400 transition hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-red-400'
const dataFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bahia' })

function formatarData(valor: string | null) {
  if (!valor) return '—'
  const data = new Date(valor)
  return Number.isFinite(data.getTime()) ? dataFormat.format(data) : '—'
}

function statusLink(link: LinkCadastro, agora: number): StatusLink {
  if (link.usado_em) return 'utilizado'
  return new Date(link.expira_em).getTime() > agora ? 'disponivel' : 'expirado'
}

export default function AdminLinksCadastro() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [gerandoLink, setGerandoLink] = useState(false)
  const [linkGerado, setLinkGerado] = useState<LinkGerado | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [erroLink, setErroLink] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [linksCadastro, setLinksCadastro] = useState<LinkCadastro[]>([])
  const [loadingLinks, setLoadingLinks] = useState(true)
  const [primeiraCarga, setPrimeiraCarga] = useState(true)
  const [falhaHistorico, setFalhaHistorico] = useState(false)
  const [excluindoLinks, setExcluindoLinks] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [pagina, setPagina] = useState(1)
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [confirmacao, setConfirmacao] = useState<string[] | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const requisicaoLinks = useRef(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const confirmacaoAberta = confirmacao !== null

  useEffect(() => {
    const atualizar = () => setAgora(Date.now())
    const timer = window.setInterval(atualizar, 30_000)
    window.addEventListener('focus', atualizar)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', atualizar)
    }
  }, [])

  useEffect(() => {
    if (!confirmacaoAberta) return
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => { if (dialog?.open) dialog.close() }
  }, [confirmacaoAberta])

  const consultarLinksCadastro = useCallback(() => {
    const atual = ++requisicaoLinks.current
    async function buscar() {
      const { data, error } = await supabase
        .from('links_cadastro_formandos')
        .select('id, created_at, expira_em, usado_em')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(limite)
      if (error) throw error
      return data ?? []
    }
    return buscar().then(data => {
      if (atual === requisicaoLinks.current) {
        setLinksCadastro(data)
        setAgora(Date.now())
        setFalhaHistorico(false)
      }
    }).catch(() => {
      if (atual === requisicaoLinks.current) setFalhaHistorico(true)
    }).finally(() => {
      if (atual === requisicaoLinks.current) setLoadingLinks(false)
    })
  }, [])

  async function loadLinksCadastro() {
    setPrimeiraCarga(false)
    setLoadingLinks(true)
    setFalhaHistorico(false)
    setSelecionados([])
    setPagina(1)
    await consultarLinksCadastro()
  }

  useEffect(() => {
    void consultarLinksCadastro()
    return () => { requisicaoLinks.current += 1 }
  }, [consultarLinksCadastro])

  async function handleLogout() {
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch {
      setError('Não foi possível encerrar a sessão.')
    }
  }

  const ocupado = gerandoLink || loadingLinks || excluindoLinks

  async function handleGerarLink() {
    if (ocupado) return
    setGerandoLink(true)
    setErroLink('')
    setSucesso('')
    setCopiado(false)
    setLinkGerado(null)
    try {
      const { data, error } = await supabase.functions.invoke('gerar-link-cadastro', { body: {} })
      if (error || typeof data?.token !== 'string' || !/^[a-f0-9]{64}$/i.test(data.token)) throw new Error('Token inválido')
      setLinkGerado({
        url: `${window.location.origin}/cadastro-formando/${data.token}`,
        id: typeof data.id === 'string' ? data.id : null,
        expiraEm: typeof data.expira_em === 'string' ? data.expira_em : null,
      })
      await loadLinksCadastro()
    } catch {
      setErroLink('Não foi possível gerar o link. Verifique sua sessão e tente novamente.')
    } finally {
      setGerandoLink(false)
    }
  }

  const registroGerado = linkGerado?.id ? linksCadastro.find(link => link.id === linkGerado.id) : undefined
  const linkIndisponivel = !!linkGerado && (
    (linkGerado.expiraEm !== null && new Date(linkGerado.expiraEm).getTime() <= agora) ||
    (!!registroGerado && statusLink(registroGerado, agora) !== 'disponivel')
  )

  async function handleCopiarLink() {
    if (!linkGerado || linkIndisponivel || ocupado) return
    setErroLink('')
    setCopiado(false)
    try {
      await navigator.clipboard.writeText(linkGerado.url)
      setCopiado(true)
    } catch {
      setErroLink('Não foi possível copiar automaticamente. Selecione o endereço e copie manualmente.')
    }
  }

  async function fecharConfirmacao() {
    if (excluindoLinks) return
    if (!await fecharDialogo(dialogRef.current)) return
    setConfirmacao(null)
  }

  async function confirmarExclusao() {
    if (!confirmacao?.length || ocupado || falhaHistorico) return
    const ids = [...confirmacao]
    setExcluindoLinks(true)
    setErroLink('')
    setSucesso('')
    try {
      const { data, error } = await supabase
        .from('links_cadastro_formandos')
        .delete()
        .in('id', ids)
        .select('id')
      if (error) throw error
      const removidos = new Set((data ?? []).map(l => l.id))
      if (linkGerado?.id && ids.includes(linkGerado.id)) {
        setLinkGerado(null)
        setCopiado(false)
      }
      await fecharDialogo(dialogRef.current)
      setConfirmacao(null)
      if (removidos.size === ids.length) {
        setSucesso(`${removidos.size} link(s) excluído(s) com sucesso.`)
      } else {
        setErroLink(`${removidos.size} de ${ids.length} links foram excluídos. Os demais podem estar indisponíveis ou sem permissão de exclusão.`)
      }
      await loadLinksCadastro()
    } catch {
      // Não repetir exclusão automaticamente diante de um resultado incerto.
      if (linkGerado?.id && ids.includes(linkGerado.id)) { setLinkGerado(null); setCopiado(false) }
      await fecharDialogo(dialogRef.current)
      setConfirmacao(null)
      setErroLink('Não foi possível confirmar a exclusão dos links. Confira o histórico atualizado antes de tentar novamente.')
      await loadLinksCadastro()
    } finally {
      setExcluindoLinks(false)
    }
  }

  const classificados = linksCadastro.map(link => ({ ...link, status: statusLink(link, agora) }))
  const linksDisponiveis = classificados.filter(link => link.status === 'disponivel').length
  const linksUtilizados = classificados.filter(link => link.status === 'utilizado').length
  const linksExpirados = classificados.filter(link => link.status === 'expirado').length
  const cards = [
    { status: 'disponivel' as const, label: 'Disponíveis', value: linksDisponiveis, Icon: Link2, color: 'text-[#c5a46d]' },
    { status: 'utilizado' as const, label: 'Utilizados', value: linksUtilizados, Icon: CheckCircle2, color: 'text-[#c5a46d]' },
    { status: 'expirado' as const, label: 'Expirados', value: linksExpirados, Icon: Link2Off, color: 'text-gray-400' },
  ]
  const taxa = classificados.length ? Math.round(linksUtilizados / classificados.length * 100) : 0
  const filtrados = classificados.filter(link => filtro === 'todos' || filtro === link.status)
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina))
  const paginaAtual = Math.min(pagina, totalPaginas)
  const visiveis = filtrados.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina)
  const idsVisiveis = visiveis.map(link => link.id)
  const selecaoVisivel = selecionados.filter(id => idsVisiveis.includes(id))
  const todosSelecionados = idsVisiveis.length > 0 && selecaoVisivel.length === idsVisiveis.length

  function alterarFiltro(valor: Filtro) {
    setFiltro(valor)
    setPagina(1)
    setSelecionados([])
  }
  function mudarPagina(valor: number) {
    setPagina(valor)
    setSelecionados([])
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={handleLogout} />
      <main className="cv-painel flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
        <div className="mx-auto max-w-[1600px] space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Links de cadastro</h1>
              <p className="mt-2 text-sm text-gray-400">Gere e gerencie os convites de novos formandos.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-label="Atualizar" data-refresh="" onClick={loadLinksCadastro} disabled={ocupado} className={secondary}>
                <RefreshCw size={16} className={loadingLinks ? 'motion-safe:animate-spin' : ''} aria-hidden="true" />
                {loadingLinks ? 'Atualizando...' : 'Atualizar'}
              </button>
              <button type="button" onClick={handleGerarLink} disabled={ocupado} className={primary}>
                <Plus size={18} aria-hidden="true" />{gerandoLink ? 'Gerando...' : 'Gerar link'}
              </button>
            </div>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-400/20 p-3 text-sm text-red-400">{error}</p>}
          {erroLink && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-400">{erroLink}</p>}
          {sucesso && <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-400">{sucesso}</p>}
          {linkGerado && (
            <section data-cv-entrada="" aria-label="Link gerado" className={painel + ' border-[#c5a46d]/30 p-4 sm:p-5'}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-semibold"><Link2 size={19} className="text-[#c5a46d]" aria-hidden="true" /> Link gerado</h2>
                <button type="button" aria-label="Ocultar link gerado" title="Ocultar link gerado" onClick={() => { setLinkGerado(null); setCopiado(false) }} disabled={ocupado} className="rounded-lg p-2 text-gray-400 hover:text-white disabled:opacity-50"><X size={18} /></button>
              </div>
              {linkIndisponivel ? <p className="mt-3 text-sm text-amber-300">Este link não está mais disponível.</p> : <>
                <p className="mt-2 text-xs text-gray-400">{linkGerado.expiraEm ? 'Válido até ' + formatarData(linkGerado.expiraEm) + ' (Bahia).' : 'Validade de 7 dias.'} Copie e compartilhe apenas com o formando convidado.</p>
                <div className="mt-4 flex flex-col gap-2 lg:flex-row">
                  <input aria-label="Endereço do link gerado" readOnly value={linkGerado.url} onFocus={e => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#131313] px-3 py-3 font-mono text-sm text-gray-300 outline-none focus:border-[#c5a46d]" />
                  <button type="button" onClick={handleCopiarLink} disabled={ocupado} className={primary}>{copiado ? <Check size={16} /> : <Copy size={16} />}{copiado ? 'Copiado!' : 'Copiar link'}</button>
                </div>
                <p role="status" className="sr-only">{copiado ? 'Link copiado.' : ''}</p>
                <p className="mt-3 text-xs text-gray-400">O endereço completo é exibido apenas nesta geração. O histórico não permite recuperar o token original.</p>
              </>}
            </section>
          )}
          <section aria-label="Indicadores dos links recentes" aria-busy={loadingLinks} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {cards.map(({ status, label, value, Icon, color }) => (
              <button key={status} type="button" data-cv-card="" aria-pressed={filtro === status} onClick={() => alterarFiltro(filtro === status ? 'todos' : status)} disabled={ocupado || falhaHistorico}
                className={painel + ' p-4 text-left transition hover:border-[#c5a46d]/60 sm:p-5 focus-visible:outline-2 focus-visible:outline-[#c5a46d] disabled:cursor-not-allowed ' + (filtro === status ? '!border-[#c5a46d]' : '')}>
                <Icon size={22} className={color} strokeWidth={1.7} aria-hidden="true" />
                <p className="mt-4 text-sm text-gray-400">{label}</p>
                {loadingLinks ? <Skeleton className="mt-2 h-8 w-16 rounded-lg bg-[#363636]!" /> : <p className="mt-1 text-3xl font-semibold tabular-nums">{falhaHistorico ? '—' : <NumeroPainel valor={value} animar={primeiraCarga} />}</p>}
              </button>
            ))}
          </section>
          <section aria-label="Taxa de utilização" className={painel + ' p-4 sm:p-5'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Taxa de utilização</h2>
              {loadingLinks ? <Skeleton className="h-6 w-12 bg-[#363636]!" /> : <p className="text-xl font-semibold tabular-nums text-[#c5a46d]">{falhaHistorico || !classificados.length ? '—' : <><NumeroPainel valor={taxa} animar={primeiraCarga} />%</>}</p>}
            </div>
            {loadingLinks ? <Skeleton className="mt-4 h-2 w-full rounded-full bg-[#363636]!" /> : falhaHistorico ? <p className="mt-3 text-sm text-gray-400">Dados indisponíveis.</p> :
              <>
                <div role="progressbar" aria-label="Taxa de utilização dos links recentes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={classificados.length ? taxa : undefined} className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <div data-cv-progresso={primeiraCarga} className="h-full rounded-full bg-[#c5a46d]" style={{ width: taxa + '%' }} />
                </div>
                <p className="mt-3 text-xs text-gray-400">{linksUtilizados} de {classificados.length} links utilizados · últimos {limite} registros</p>
              </>}
          </section>
          <section aria-labelledby="titulo-historico" aria-busy={loadingLinks} className={painel + ' overflow-hidden'}>
            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="titulo-historico" className="text-lg font-semibold">Histórico de links</h2>
                  <p className="mt-1 text-xs text-gray-400">Indicadores e histórico dos últimos {limite} registros.</p>
                </div>
                <select aria-label="Filtrar links por status" value={filtro} onChange={e => alterarFiltro(e.target.value as Filtro)}
                  className="rounded-lg border border-white/10 bg-[#131313] px-3 py-2.5 text-sm text-gray-300 outline-none focus:border-[#c5a46d]" disabled={ocupado}>
                  <option value="todos">Todos os status</option>
                  {Object.entries(statusLabels).map(([valor, label]) => <option key={valor} value={valor}>{label}</option>)}
                </select>
              </div>
            </div>
            {loadingLinks ? <div role="status" className="space-y-4 border-t border-white/10 p-5">
              <span className="sr-only">Carregando histórico</span>
              {[0, 1, 2, 3].map(i => <div key={i} className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded bg-[#363636]!" /><Skeleton className="h-8 flex-1 bg-[#363636]!" /><Skeleton className="h-6 w-20 bg-[#363636]!" /></div>)}
            </div> : falhaHistorico ? <p role="alert" className="border-t border-white/10 p-8 text-center text-sm text-red-400">Não foi possível carregar o histórico. Use Atualizar para tentar novamente.</p> :
              !visiveis.length ? <div className="flex flex-col items-center gap-3 border-t border-white/10 p-8 text-center">
                {classificados.length ? <SearchX size={32} className="text-[#c5a46d]" strokeWidth={1.5} /> : <Link2 size={32} className="text-[#c5a46d]" strokeWidth={1.5} />}
                <p className="font-medium">{classificados.length ? 'Nenhum link neste filtro' : 'Nenhum link gerado'}</p>
                {filtro !== 'todos' && <button type="button" className={secondary} onClick={() => alterarFiltro('todos')}>Limpar filtro</button>}
              </div> : <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/10 bg-white/[0.025] px-4 py-3 sm:px-5">
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input type="checkbox" checked={todosSelecionados} disabled={ocupado} onChange={() => setSelecionados(todosSelecionados ? [] : idsVisiveis)} className="h-4 w-4 accent-[#c5a46d]" /> Selecionar página
                  </label>
                  <button type="button" className={danger} disabled={ocupado || selecaoVisivel.length === 0} onClick={() => setConfirmacao([...selecaoVisivel])}><Trash2 size={15} aria-hidden="true" /> Excluir selecionados ({selecaoVisivel.length})</button>
                </div>
                <div className="hidden grid-cols-[20px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_120px_40px] gap-3 px-5 py-3 text-xs text-gray-400 xl:grid">
                  <span /><span>Gerado em</span><span>Expira em</span><span>Utilizado em</span><span>Status</span><span className="sr-only">Ações</span>
                </div>
                <ul className="divide-y divide-white/10 border-t border-white/10">
                  {visiveis.map(link => <li data-cv-linha="" key={link.id} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-4 sm:px-5 xl:grid-cols-[20px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_120px_40px] xl:items-center">
                    <input type="checkbox" aria-label={'Selecionar link gerado em ' + formatarData(link.created_at) + ' (' + link.id + ')'} checked={selecionados.includes(link.id)} disabled={ocupado} onChange={() => setSelecionados(atuais => atuais.includes(link.id) ? atuais.filter(id => id !== link.id) : [...atuais, link.id])} className="mt-1 h-4 w-4 accent-[#c5a46d] xl:mt-0" />
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium"><span className="text-gray-400 xl:hidden">Gerado em: </span>{formatarData(link.created_at)}</p>
                      <p className="mt-1 text-xs text-gray-400 xl:hidden">Expira em: {formatarData(link.expira_em)}</p>
                      {link.usado_em && <p className="mt-1 text-xs text-gray-400 xl:hidden">Utilizado em: {formatarData(link.usado_em)}</p>}
                      <span className={'mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs xl:hidden ' + statusClasses[link.status]}>{statusLabels[link.status]}</span>
                    </div>
                    <p className="hidden text-sm text-gray-400 xl:block">{formatarData(link.expira_em)}</p>
                    <p className="hidden text-sm text-gray-400 xl:block">{formatarData(link.usado_em)}</p>
                    <span className={'hidden w-fit rounded-full border px-2.5 py-1 text-xs xl:inline-flex ' + statusClasses[link.status]}>{statusLabels[link.status]}</span>
                    <button type="button" title="Excluir link" aria-label={'Excluir link gerado em ' + formatarData(link.created_at) + ' (' + link.id + ')'} onClick={() => setConfirmacao([link.id])} disabled={ocupado} className="rounded-lg p-2 text-gray-400 hover:bg-white/5 hover:text-red-400 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#c5a46d]"><Trash2 size={18} aria-hidden="true" /></button>
                  </li>)}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-4 sm:px-5">
                  <p className="text-xs text-gray-400" aria-live="polite">{(paginaAtual - 1) * porPagina + 1}–{Math.min(paginaAtual * porPagina, filtrados.length)} de {filtrados.length} links</p>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label="Página anterior" disabled={ocupado || paginaAtual <= 1} className={secondary + ' !p-2'} onClick={() => mudarPagina(paginaAtual - 1)}><ChevronLeft size={18} /></button>
                    <span className="text-xs tabular-nums text-gray-400">{paginaAtual} / {totalPaginas}</span>
                    <button type="button" aria-label="Próxima página" disabled={ocupado || paginaAtual >= totalPaginas} className={secondary + ' !p-2'} onClick={() => mudarPagina(paginaAtual + 1)}><ChevronRight size={18} /></button>
                  </div>
                </div>
              </>}
          </section>
        </div>
      </main>
      {confirmacao && (
        <dialog ref={dialogRef} aria-labelledby="titulo-exclusao" onCancel={e => { e.preventDefault(); fecharConfirmacao() }} className="cv-dialogo fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-white/15 bg-[#1b1b1b] p-5 text-white shadow-2xl backdrop:bg-black/80 sm:p-6">
          <AlertTriangle size={26} className="text-red-400" aria-hidden="true" />
          <h2 id="titulo-exclusao" className="mt-4 text-lg font-semibold">Excluir {confirmacao.length} link(s)?</h2>
          <p className="mt-3 text-sm leading-relaxed text-gray-300">A exclusão remove os registros do histórico e invalida links ainda disponíveis. Essa ação é permanente.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus onClick={fecharConfirmacao} disabled={excluindoLinks} className={secondary}>Cancelar</button>
            <button type="button" onClick={confirmarExclusao} disabled={ocupado} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-red-400">{excluindoLinks ? 'Excluindo...' : 'Excluir definitivamente'}</button>
          </div>
        </dialog>
      )}
    </div>
  )
}
