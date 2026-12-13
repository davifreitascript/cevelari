import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import HistoricoLinksModal from '../components/admin/HistoricoLinksModal'
import PagamentoPix from '../components/PagamentoPix'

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

    const { data, error } = await supabase
      .from('links_cadastro_formandos')
      .select('id, created_at, expira_em, usado_em')
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      console.error('Erro ao carregar links:', error)
    } else {
      setLinksCadastro(data ?? [])
    }

    setLoadingLinks(false)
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
    { label: 'Formandos', value: counts.formandos },
  ]

  return (
    <div className="min-h-screen bg-[#111111] text-white flex">

      <aside className="w-64 bg-[#181818] border-r border-[#c5a46d]/20 p-6 hidden md:flex flex-col">
        <div className="mb-12">
          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs">
            Administração
          </p>
          <h1 className="text-2xl font-serif mt-3">
            Formatura
          </h1>
        </div>
        <div className="flex-col flex-1 justify-center gap-4">
          <nav className="space-y-4 text-sm">
            <p className="text-[#c5a46d]">Visão geral</p>
            <Link
              to="/admin/formandos"
              className="text-gray-400 hover:text-[#c5a46d] transition"
            >
              Formandos
            </Link>
            <p className="text-gray-400">Lista de presentes</p>

            <Link
              to="/admin/atendimentos"
              className="block text-gray-400 hover:text-[#c5a46d] transition"
            >
              Atendimentos
            </Link>

          </nav>

          <div className="">
            <button
              onClick={handleLogout}
              className="text-gray-400 hover:text-[#c5a46d] text-sm"
            >
              Sair da administração
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-3 sm:p-6 md:p-10">

        <div className="mb-5 flex justify-end">
          <Link
            to="/admin/atendimentos"
            className="border border-[#c5a46d]/40 px-5 py-3 text-sm text-[#c5a46d] transition hover:bg-[#c5a46d]/10"
          >
            Central de atendimento
          </Link>
        </div>

        {error && (
          <p className="text-red-400 mb-6">{error}</p>
        )}

        <section className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">

          {cards.map((card) => (
            <div
              key={card.label}
              className="bg-[#1b1b1b] border border-[#c5a46d]/20 p-3 sm:p-6 rounded-sm"
            >
              <p className="text-gray-400 text-xs sm:text-sm">
                {card.label}
              </p>

              <p className="text-[#c5a46d] text-2xl sm:text-4xl font-serif mt-1 sm:mt-4">
                {loading ? '...' : card.value}
              </p>
            </div>
          ))}

        </section>

        <section className="mt-5 sm:mt-10 border border-[#c5a46d]/20 bg-[#181818] p-3 sm:p-6">

          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4 sm:mb-6">

            <h3 className="text-lg sm:text-xl font-serif">
              Histórico de links de cadastro
            </h3>

            <div className="grid grid-cols-2 sm:flex items-center gap-2">

              <button
                onClick={handleGerarLink}
                disabled={gerandoLink}
                className="bg-[#c5a46d] text-[#111111] px-6 py-3 col-span-2 text-sm font-medium hover:bg-[#d6b982] transition disabled:opacity-50"
              >
                {gerandoLink ? 'Gerando link...' : 'Gerar link de cadastro'}
              </button>

              <button
                onClick={loadLinksCadastro}
                disabled={loadingLinks}
                className="border border-[#c5a46d] text-[#c5a46d] px-5 py-2 text-sm hover:bg-[#c5a46d]/10 transition disabled:opacity-50"
              >
                {loadingLinks ? 'Atualizando...' : 'Atualizar histórico'}
              </button>

              <button
                onClick={() => setHistoricoAberto(true)}
                className="border border-[#c5a46d]/40 text-[#c5a46d] px-5 py-2 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Ver histórico
              </button>

            </div>
          </div>

          {erroLink && (
            <p className="text-red-400 text-sm mb-4">
              {erroLink}
            </p>
          )}

          {linkGerado && (
            <div className="w-full min-w-0 mb-4 border border-[#c5a46d]/30 p-3 sm:p-5">
              <p className=" text-[#c5a46d] text-sm mb-3">
                O link é válido por 7 dias
              </p>

              <p className="text-gray-300 text-sm break-all mb-5">
                {linkGerado}
              </p>

              <button
                onClick={handleCopiarLink}
                className="border border-[#c5a46d] text-[#c5a46d] px-5 py-2 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Copiar link
              </button>
            </div>
          )}

          <HistoricoLinksModal
            aberto={historicoAberto}
            onFechar={() => setHistoricoAberto(false)}
            links={linksCadastro}
            carregando={loadingLinks}
            onExcluir={handleExcluirLinks}
            excluindo={excluindoLinks}
          />

          <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-8">

            <div className="bg-[#1b1b1b] border border-green-500/20 p-5">
              <p className="text-gray-400 text-xs sm:text-sm">
                Links disponíveis
              </p>
              <p className="text-green-400 text-3xl font-serif mt-3">
                {linksDisponiveis}
              </p>
            </div>

            <div className="bg-[#1b1b1b] border border-blue-500/20 p-5">
              <p className="text-gray-400 text-xs sm:text-sm">
                Links utilizados
              </p>
              <p className="text-blue-400 text-3xl font-serif mt-3">
                {linksUtilizados}
              </p>
            </div>

            <div className="bg-[#1b1b1b] border border-red-500/20 p-5">
              <p className="text-gray-400 text-xs sm:text-sm">
                Links expirados
              </p>
              <p className="text-red-400 text-3xl font-serif mt-3">
                {linksExpirados}
              </p>
            </div>

          </div>
        </section>


        <section className="mt-5 sm:mt-10 border border-[#c5a46d]/20 bg-[#181818] p-3 sm:p-6">

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

            <div>
              <h3 className="text-lg sm:text-xl font-serif">
                Testes financeiros
              </h3>

              <p className="mt-2 text-sm text-gray-400">
                Ambiente de teste do Mercado Pago.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGerarPix}
              disabled={gerandoPix}
              className="bg-[#c5a46d] text-[#111111] px-6 py-3 text-sm font-medium hover:bg-[#d6b982] transition disabled:opacity-50"
            >
              {gerandoPix
                ? 'Gerando Pix...'
                : 'Gerar Pix de teste'}
            </button>

          </div>

          <p className="mt-4 text-xs text-amber-400">
            Cobrança de teste de R$ 50,00.
            Não realize pagamentos reais.
          </p>

          {erroPix && (
            <p className="mt-4 text-sm text-red-400">
              {erroPix}
            </p>
          )}

          {pixTeste && (
            <div className="mt-6">
              <PagamentoPix
                key={pixTeste.order_id}
                valor={Number(pixTeste.valor)}
                qrCode={pixTeste.qr_code}
                qrCodeBase64={pixTeste.qr_code_base64 ?? ''}
              />
            </div>
          )}

        </section>

      </main>
    </div>
  )
}