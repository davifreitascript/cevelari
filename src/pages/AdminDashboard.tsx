import { GraduationCap, Link2, CheckCircle2, Clock, Plus, RefreshCw, History, Copy, Headphones, Wallet, AlertTriangle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import HistoricoLinksModal from '../components/admin/HistoricoLinksModal'
import PagamentoPix from '../components/PagamentoPix'
import PainelSidebar from '../components/PainelSidebar'
import AdminBreadcrumb from '../components/admin/AdminBreadcrumb'
import Skeleton from '../components/Skeleton'

interface DashboardCounts {
  formandos: number
}

interface LinkCadastro {
  id: string
  created_at: string
  expira_em: string
  usado_em: string | null
}

interface PixTeste {
  order_id: string
  pagamento_id: string
  valor: string
  status: string
  qr_code: string
  qr_code_base64: string | null
}

export default function AdminDashboard() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  const [counts, setCounts] = useState<DashboardCounts>({
    formandos: 0,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [gerandoLink, setGerandoLink] = useState(false)
  const [linkGerado, setLinkGerado] = useState('')
  const [erroLink, setErroLink] = useState('')

  const [linksCadastro, setLinksCadastro] = useState<LinkCadastro[]>([])
  const [loadingLinks, setLoadingLinks] = useState(true)
  const [falhaHistorico, setFalhaHistorico] = useState(false)
  const [historicoAberto, setHistoricoAberto] = useState(false)
  const [excluindoLinks, setExcluindoLinks] = useState(false)
  const [gerandoPix, setGerandoPix] = useState(false)
  const [pixTeste, setPixTeste] = useState<PixTeste | null>(null)
  const [erroPix, setErroPix] = useState('')

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true)
      setError('')

      const { count, error } = await supabase
        .from('formandos')
        .select('*', {
          count: 'exact',
          head: true,
        })

      if (error) {
        setError('Não foi possível carregar os indicadores.')
        setLoading(false)
        return
      }

      setCounts({
        formandos: count ?? 0,
      })

      setLoading(false)
    }

    loadDashboard()
  }, [])

  async function loadLinksCadastro() {
    setLoadingLinks(true)

    setFalhaHistorico(false)
    try {
      const { data, error } = await supabase
        .from('links_cadastro_formandos')
        .select('id, created_at, expira_em, usado_em')
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) throw error
      setLinksCadastro(data ?? [])
    } catch (error) {
      console.error('Erro ao carregar links:', error)
      setFalhaHistorico(true)
    } finally {
      setLoadingLinks(false)
    }
  }

  useEffect(() => {
    loadLinksCadastro()
  }, [])

  async function handleLogout() {
    try {
      await signOut()
      navigate('/admin/login', { replace: true })
    } catch {
      setError('Não foi possível encerrar a sessão.')
    }
  }

  async function handleGerarLink() {
    setGerandoLink(true)
    setErroLink('')
    setLinkGerado('')

    try {
      const { data, error } = await supabase.functions.invoke(
        'gerar-link-cadastro',
        {
          body: {},
        }
      )

      if (error) {
        throw error
      }

      if (!data?.token) {
        throw new Error('A função não retornou um token válido.')
      }

      const link = `${window.location.origin}/cadastro-formando/${data.token}`

      setLinkGerado(link)
      await loadLinksCadastro()
    } catch (error) {
      console.error('Erro ao gerar link:', error)
      setErroLink(
        'Não foi possível gerar o link. Verifique sua sessão e tente novamente.'
      )
    } finally {
      setGerandoLink(false)
    }
  }

  async function handleCopiarLink() {
    try {
      await navigator.clipboard.writeText(linkGerado)
    } catch {
      setErroLink('Não foi possível copiar o link automaticamente.')
    }
  }

  async function handleExcluirLinks(ids: string[]): Promise<boolean> {
    setExcluindoLinks(true)

    try {
      const { error } = await supabase
        .from('links_cadastro_formandos')
        .delete()
        .in('id', ids)

      if (error) throw error

      await loadLinksCadastro()

      return true
    } catch (error) {
      console.error('Erro ao excluir links:', error)
      setErroLink('Não foi possível excluir os links. Tente novamente.')
      return false
    } finally {
      setExcluindoLinks(false)
    }
  }


  async function handleGerarPix() {
    if (gerandoPix) return

    setGerandoPix(true)
    setErroPix('')
    setPixTeste(null)

    try {
      const { data, error } = await supabase.functions.invoke(
        'gerar-pix',
        {
          body: {
            tentativa_id: crypto.randomUUID(),
          },
        }
      )

      if (error) throw error

      if (!data?.sucesso || !data?.qr_code) {
        throw new Error('O Mercado Pago não retornou um Pix válido.')
      }

      setPixTeste(data)
    } catch (error) {
      console.error('Erro ao gerar Pix:', error)
      setErroPix('Não foi possível gerar o Pix de teste.')
    } finally {
      setGerandoPix(false)
    }
  }


  const linksDisponiveis = linksCadastro.filter(
    (link) =>
      !link.usado_em &&
      new Date(link.expira_em) > new Date()
  ).length

  const linksUtilizados = linksCadastro.filter(
    (link) => Boolean(link.usado_em)
  ).length

  const linksExpirados = linksCadastro.filter(
    (link) =>
      !link.usado_em &&
      new Date(link.expira_em) <= new Date()
  ).length

  const cards = [
    { label: 'Formandos', value: counts.formandos, icon: GraduationCap, color: 'text-[#c5a46d]', bg: 'bg-[#c5a46d]/10', busy: loading },
    { label: 'Links disponíveis', value: linksDisponiveis, icon: Link2, color: 'text-emerald-400', bg: 'bg-emerald-400/10', busy: loadingLinks },
    { label: 'Links utilizados', value: linksUtilizados, icon: CheckCircle2, color: 'text-blue-400', bg: 'bg-blue-400/10', busy: loadingLinks },
    { label: 'Links expirados', value: linksExpirados, icon: Clock, color: 'text-red-400', bg: 'bg-red-400/10', busy: loadingLinks },
  ]
  const taxa = linksCadastro.length ? Math.round(linksUtilizados / linksCadastro.length * 100) : 0
  const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#c5a46d] px-4 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#d6b982] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]'
  const secondary = 'inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-3 text-sm text-gray-300 transition hover:bg-white/5 hover:text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#c5a46d]'

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
      <PainelSidebar area="admin" onLogout={handleLogout} />
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 xl:p-10">
        <div className="mx-auto max-w-[1600px] space-y-6">
          <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="text-xs font-medium tracking-wide text-gray-400"><AdminBreadcrumb /></div>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Visão geral</h1>
              <p className="mt-2 text-sm text-gray-400">Acompanhe e gerencie sua plataforma.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/admin/atendimentos" className={secondary}><Headphones size={17} aria-hidden="true" /> Central de atendimento</Link>
              <button type="button" onClick={handleGerarLink} disabled={gerandoLink} className={primary}><Plus size={18} aria-hidden="true" />{gerandoLink ? 'Gerando link...' : 'Gerar link de cadastro'}</button>
            </div>
          </header>
          {error && <p role="alert" className="rounded-lg border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-400">{error}</p>}
          <p className="text-xs text-gray-400">Indicadores de links referentes aos últimos 20 registros.</p>
          <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 xl:grid-cols-4 sm:gap-4">
            {cards.map(({ label, value, icon: Icon, color, bg, busy }) => (
              <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-[#1b1b1b] p-4 sm:p-5">
                <div className={`inline-flex rounded-lg p-2.5 ${bg} ${color}`}><Icon size={20} aria-hidden="true" /></div>
                <p className="mt-4 text-xs sm:text-sm text-gray-400">{label}</p>
                <div className="mt-1 flex min-h-9 items-center" aria-busy={busy}>
                  {busy ? (
                    <>
                      <span className="sr-only">Carregando {label}</span>
                      <Skeleton className="h-8 w-16 bg-[#363636]!" />
                    </>
                  ) : (
                    <p className="text-3xl font-semibold tabular-nums tracking-tight">{falhaHistorico && label !== 'Formandos' ? '—' : value}</p>
                  )}
                </div>
              </div>
            ))}
          </section>
          <section className="rounded-xl border border-white/10 bg-[#181818] p-4 sm:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Links de cadastro</h2>
                <p className="mt-1 text-sm text-gray-400">Gerencie os convites de novos formandos.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={loadLinksCadastro} disabled={loadingLinks} className={secondary}><RefreshCw size={16} className={loadingLinks ? 'animate-spin' : ''} aria-hidden="true" />{loadingLinks ? 'Atualizando...' : 'Atualizar histórico'}</button>
                <button type="button" onClick={() => setHistoricoAberto(true)} className={secondary}><History size={17} aria-hidden="true" />Ver histórico</button>
              </div>
            </div>
            {erroLink && <p role="alert" className="mt-4 text-sm text-red-400">{erroLink}</p>}
            {linkGerado && (
              <div className="mt-5 min-w-0 rounded-lg border border-[#c5a46d]/25 bg-[#c5a46d]/5 p-4">
                <p className="text-sm font-medium text-[#c5a46d]">Link gerado · válido por 7 dias</p>
                <p className="my-3 break-all text-sm text-gray-300">{linkGerado}</p>
                <button type="button" onClick={handleCopiarLink} className={secondary}><Copy size={16} aria-hidden="true" />Copiar link</button>
              </div>
            )}
            <div className="mt-5 border-t border-white/10 pt-5">
              {loadingLinks ? (
                <div role="status">
                  <span className="sr-only">Carregando histórico...</span>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-gray-300">Taxa de utilização dos links recentes</span>
                    <Skeleton className="h-5 w-10 shrink-0 bg-[#363636]!" />
                  </div>
                  <Skeleton className="mt-3 h-2 w-full rounded-full bg-[#363636]!" />
                  <Skeleton className="mt-3 h-4 w-2/3 max-w-xs bg-[#363636]!" />
                </div>
              ) : falhaHistorico ? (
                <p role="alert" className="text-sm text-red-400">Não foi possível carregar o histórico. Atualize para tentar novamente.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-gray-300">Taxa de utilização dos links recentes</span>
                    <span className="font-semibold tabular-nums text-[#c5a46d]">{!linksCadastro.length ? '—' : `${taxa}%`}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Taxa de utilização dos links recentes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={!linksCadastro.length ? undefined : taxa}>
                    <div className="h-full rounded-full bg-[#c5a46d] transition-all" style={{ width: `${taxa}%` }} />
                  </div>
                  <p className="mt-3 text-xs text-gray-400">{`${linksUtilizados} de ${linksCadastro.length} links utilizados · últimos 20 registros`}</p>
                </>
              )}
            </div>
          </section>
          <HistoricoLinksModal aberto={historicoAberto} onFechar={() => setHistoricoAberto(false)} links={linksCadastro} carregando={loadingLinks} falha={falhaHistorico} onTentarNovamente={loadLinksCadastro} onExcluir={handleExcluirLinks} excluindo={excluindoLinks} />
          <section className="rounded-xl border border-white/10 bg-[#181818] p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[#c5a46d]/10 p-3 text-[#c5a46d]"><Wallet size={22} aria-hidden="true" /></div>
                <div><h2 className="text-lg font-semibold">Testes financeiros</h2><p className="mt-1 text-sm text-gray-400">Ambiente de teste do Mercado Pago.</p></div>
              </div>
              <button type="button" onClick={handleGerarPix} disabled={gerandoPix} className={primary}>{gerandoPix ? 'Gerando Pix...' : 'Gerar Pix de teste'}</button>
            </div>
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-400/15 bg-amber-400/5 p-3 text-xs text-amber-300"><AlertTriangle size={16} className="shrink-0" aria-hidden="true" /><p>Cobrança de teste de R$ 50,00. Não realize pagamentos reais.</p></div>
            {erroPix && <p role="alert" className="mt-4 text-sm text-red-400">{erroPix}</p>}
            {pixTeste && <div className="mt-6"><PagamentoPix key={pixTeste.order_id} valor={Number(pixTeste.valor)} qrCode={pixTeste.qr_code} qrCodeBase64={pixTeste.qr_code_base64 ?? ''} /></div>}
          </section>
        </div>
      </main>
    </div>
  )
}