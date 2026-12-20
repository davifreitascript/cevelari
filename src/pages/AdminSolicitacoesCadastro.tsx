import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RefreshCw, UserCheck, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import PainelSidebar from '../components/PainelSidebar'

type Status = 'pendente' | 'aprovado' | 'recusado'
type Solicitacao = {
  id: string
  nome: string | null
  curso: string | null
  email: string
  status: Status
  solicitado_em: string | null
  decidido_em: string | null
}

const painel = 'rounded-xl border border-white/10 bg-[#1b1b1b]'
const botao = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2.5 text-sm text-gray-300 transition hover:border-[#c5a46d]/60 disabled:opacity-50 disabled:cursor-not-allowed'
const titulos: Record<Status, string> = { pendente: 'Pendentes', aprovado: 'Aprovadas', recusado: 'Recusadas' }
const porPagina = 20
const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bahia' })

export default function AdminSolicitacoesCadastro() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [filtro, setFiltro] = useState<Status>('pendente')
  const [pagina, setPagina] = useState(0)
  const [revisao, setRevisao] = useState(0)
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([])
  const [total, setTotal] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [falhaLista, setFalhaLista] = useState(false)
  const [acao, setAcao] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  useEffect(() => {
    let ativo = true
    async function consultar() {
      setCarregando(true)
      setFalhaLista(false)
      try {
        const { data, count, error } = await supabase.from('solicitacoes_cadastro_formando')
          .select('id,nome,curso,email,status,solicitado_em,decidido_em', { count: 'exact' })
          .eq('status', filtro).order('solicitado_em', { ascending: false }).order('id', { ascending: false })
          .range(pagina * porPagina, (pagina + 1) * porPagina - 1)
        if (error) throw error
        if (!ativo) return
        if (pagina > 0 && (count ?? 0) <= pagina * porPagina) { setPagina(0); return }
        setSolicitacoes(data ?? [])
        setTotal(count ?? 0)
      } catch {
        if (ativo) { setFalhaLista(true); setErro('Não foi possível carregar as solicitações.') }
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    void consultar()
    return () => { ativo = false }
  }, [filtro, pagina, revisao])

  async function decidir(s: Solicitacao, aprovar: boolean) {
    if (acao || carregando || s.status !== 'pendente') return
    const mensagem = aprovar
      ? `Aprovar o acesso de ${s.nome}? O cadastro ficará oculto no site até ser publicado manualmente.`
      : `Recusar o cadastro de ${s.nome}? O acesso ao painel permanecerá bloqueado.`
    if (!window.confirm(mensagem)) return
    setAcao(s.id)
    setErro('')
    setSucesso('')
    try {
      const { data, error } = await supabase.rpc('decidir_solicitacao_cadastro_formando', { p_id: s.id, p_aprovar: aprovar })
      if (error) {
        if (error.message.includes('EMAIL_NAO_CONFIRMADO')) { setErro('O e-mail desta conta não está confirmado ou foi alterado.'); return }
        if (error.message.includes('CADASTRO_EXISTENTE') || error.code === '23505') { setErro('Já existe um cadastro vinculado a este e-mail ou conta.'); return }
        if (error.code === '42501') { setErro('A operação requer uma sessão administrativa com autenticação em dois fatores.'); return }
        if (error.message.includes('SOLICITACAO_INDISPONIVEL')) {
          setErro('A solicitação já foi analisada. A lista será atualizada.')
          setRevisao(r => r + 1)
          return
        }
        throw error
      }
      if (data !== (aprovar ? 'aprovado' : 'recusado')) throw new Error('Resposta inesperada')
      setSucesso(aprovar ? 'Conta aprovada. O formando já pode entrar no painel.' : 'Solicitação recusada.')
      setRevisao(r => r + 1)
    } catch {
      setErro('Não foi possível concluir a análise. Atualize a lista antes de tentar novamente.')
    } finally { setAcao(null) }
  }

  async function sair() {
    try { await signOut(); navigate('/login', { replace: true }) }
    catch { setErro('Não foi possível sair da conta.') }
  }
  const bloqueado = carregando || acao !== null

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={sair} />
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
        <div className="mx-auto max-w-5xl space-y-5">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Solicitações de cadastro</h1>
              <p className="mt-2 text-sm text-gray-400">Analise os cadastros diretos antes de liberar o acesso ao painel.</p>
            </div>
            <button type="button" data-refresh="" aria-label="Atualizar" className={botao} disabled={bloqueado} onClick={() => { setErro(''); setRevisao(v => v + 1) }}><RefreshCw size={16} aria-hidden /> Atualizar</button>
          </header>
          {sucesso && <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-400">{sucesso}</p>}
          {erro && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-400">{erro}</p>}
          <section className={painel + ' overflow-hidden'} aria-busy={carregando}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
              <label className="text-sm text-gray-400">Status
                <select value={filtro} disabled={bloqueado} onChange={e => { setFiltro(e.target.value as Status); setPagina(0); setErro(''); setSucesso('') }}
                  className="ml-2 rounded-lg border border-white/15 bg-[#222222] px-3 py-2 text-sm text-white">
                  {Object.entries(titulos).map(([value,label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
              <span className="text-xs text-gray-400">{carregando || falhaLista ? '—' : total + ' solicitações'}</span>
            </div>
            {carregando ? <p role="status" className="p-8 text-center text-sm text-gray-400">Carregando solicitações…</p>
              : falhaLista ? <p className="p-8 text-center text-sm text-gray-400">Use Atualizar para tentar novamente.</p>
              : !solicitacoes.length ? <div className="space-y-3 p-10 text-center"><Users size={28} className="mx-auto text-[#c5a46d]" aria-hidden /><p className="text-sm text-gray-400">Nenhuma solicitação neste status.</p></div>
              : <ul className="divide-y divide-white/10">
                  {solicitacoes.map(s => <li key={s.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">{s.nome}</p>
                      <p className="mt-1 break-all text-sm text-gray-400">{s.email}</p>
                      <p className="mt-1 break-words text-xs text-gray-400">{s.curso} · {s.solicitado_em ? formatoData.format(new Date(s.solicitado_em)) : '—'}</p>
                    </div>
                    {s.status === 'pendente' ? <div className="flex shrink-0 flex-wrap gap-2">
                      <button type="button" className={botao + ' text-red-400'} disabled={bloqueado} onClick={() => decidir(s,false)}>Recusar</button>
                      <button type="button" disabled={bloqueado} onClick={() => decidir(s,true)} className="inline-flex items-center gap-2 rounded-lg bg-[#c5a46d] px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#d7ba85] disabled:opacity-50"><UserCheck size={16} aria-hidden /> Aprovar</button>
                    </div> : <span className="text-xs text-gray-400">{s.status === 'aprovado' ? 'Aprovada' : 'Recusada'} {s.decidido_em && '· ' + formatoData.format(new Date(s.decidido_em))}</span>}
                  </li>)}
                </ul>}
            {total > porPagina && <footer className="flex items-center justify-between border-t border-white/10 p-4">
              <button type="button" className={botao} aria-label="Anterior" disabled={bloqueado || pagina === 0} onClick={() => setPagina(p => p - 1)}><ChevronLeft size={18} /></button>
              <span className="text-xs text-gray-400">{pagina + 1} / {Math.ceil(total / porPagina)}</span>
              <button type="button" className={botao} aria-label="Próxima" disabled={bloqueado || (pagina + 1) * porPagina >= total} onClick={() => setPagina(p => p + 1)}><ChevronRight size={18} /></button>
            </footer>}
          </section>
        </div>
      </main>
    </div>
  )
}
