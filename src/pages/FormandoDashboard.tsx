import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import PainelSidebar from '../components/PainelSidebar'
import Skeleton from '../components/Skeleton'

interface Formando {
  id: string
  nome: string
  curso: string
  mensagem: string | null
  foto_url: string
}

export default function FormandoDashboard() {
  const { signOut, formandoId } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [formando, setFormando] = useState<Formando | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [conectandoMP, setConectandoMP] = useState(false)
  const [mpConectado, setMpConectado] = useState(false)
  const [mpLoading, setMpLoading] = useState(true)
  const [mpErro, setMpErro] = useState('')
  const [mpAviso, setMpAviso] = useState('')
  const [confirmarDesconexao, setConfirmarDesconexao] = useState(false)
  const [desconectandoMP, setDesconectandoMP] = useState(false)

  useEffect(() => {
    async function loadFormando() {
      if (!formandoId) {
        setError('Não foi possível identificar seu cadastro.')
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('formandos')
        .select('id, nome, curso, mensagem, foto_url')
        .eq('id', formandoId)
        .maybeSingle()

      if (error || !data) {
        setError('Não foi possível carregar seus dados.')
      } else {
        setFormando(data)
      }

      setLoading(false)
    }

    loadFormando()
  }, [formandoId])

  useEffect(() => {
    let cancelado = false

    async function verificarMercadoPago() {
      setMpLoading(true)
      setMpErro('')
      setMpConectado(false)

      try {
        const { data, error } = await supabase.rpc(
          'status_mercadopago'
        )

        if (error) throw error

        if (!cancelado) {
          setMpConectado(data === true)
        }
      } catch {
        if (!cancelado) {
          setMpErro('Não foi possível verificar sua conexão.')
        }
      } finally {
        if (!cancelado) {
          setMpLoading(false)
        }
      }
    }

    if (formandoId) {
      verificarMercadoPago()
    }

    return () => {
      cancelado = true
    }
  }, [formandoId])


  useEffect(() => {
    const status = searchParams.get('mercadopago')

    if (!status) return

    switch (status) {
      case 'sucesso':
        setMpAviso('Conta Mercado Pago conectada com sucesso!')
        break

      case 'cancelado':
        setMpErro('A conexão com o Mercado Pago foi cancelada.')
        break

      case 'invalido':
        setMpErro('A solicitação expirou ou é inválida. Tente novamente.')
        break

      case 'conta_em_uso':
        setMpErro('Esta conta Mercado Pago já está vinculada a outro formando.')
        break

      default:
        setMpErro('Não foi possível concluir a conexão.')
    }

    const novosParametros = new URLSearchParams(searchParams)
    novosParametros.delete('mercadopago')

    setSearchParams(novosParametros, { replace: true })
  }, [searchParams, setSearchParams])


  async function handleLogout() {
    try {
      await signOut()
      navigate('/formando/login', { replace: true })
    } catch {
      setError('Não foi possível encerrar sua sessão.')
    }
  }

  async function handleConectarMercadoPago() {
    if (conectandoMP) return

    setConectandoMP(true)
    setMpErro('')
    setMpAviso('')

    try {
      const { data, error } = await supabase.functions.invoke(
        'mercadopago-oauth-iniciar'
      )

      if (error || !data?.authorization_url) {
        throw new Error('Não foi possível iniciar a conexão.')
      }

      window.location.href = data.authorization_url
    } catch {
      setMpErro('Não foi possível conectar ao Mercado Pago. Tente novamente.')
    } finally {
      setConectandoMP(false)
    }
  }

  async function handleDesconectarMercadoPago() {
    if (desconectandoMP) return

    setDesconectandoMP(true)
    setMpErro('')
    setMpAviso('')

    try {
      const { data, error } = await supabase.rpc(
        'desconectar_mercadopago'
      )

      if (error || data !== true) {
        throw new Error('Falha ao desconectar.')
      }

      setMpConectado(false)
      setConfirmarDesconexao(false)
      setMpAviso('Conta Mercado Pago desconectada com sucesso.')
    } catch {
      setMpErro('Não foi possível desconectar a conta. Tente novamente.')
      setConfirmarDesconexao(false)
    } finally {
      setDesconectandoMP(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">
        <PainelSidebar area="formando" onLogout={handleLogout} />
        <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">
          <span role="status" className="sr-only">Carregando seu painel...</span>
          <div aria-hidden="true">
            <div className="mb-10">
              <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">Painel individual</p>
              <Skeleton className="h-9 sm:h-10 w-full max-w-sm !bg-[#363636]" />
              <p className="text-gray-400 text-sm mt-3">Gerencie suas informações e sua lista de presentes.</p>
            </div>
            <section className="border border-[#c5a46d]/20 bg-[#181818] p-5 sm:p-8">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <Skeleton className="w-32 h-32 shrink-0 !rounded-full !bg-[#363636]" />
                <div className="w-full max-w-xl flex flex-col items-center sm:items-start">
                  <Skeleton className="h-8 w-3/4 !bg-[#363636]" />
                  <Skeleton className="mt-2 h-6 w-1/2 !bg-[#363636]" />
                  <Skeleton className="mt-4 h-5 w-full !bg-[#363636]" />
                  <Skeleton className="mt-1 h-5 w-2/3 !bg-[#363636]" />
                </div>
              </div>
            </section>
            <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-6 sm:p-8">
              <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">Financeiro</p>
              <h3 className="text-xl font-serif mb-3">Recebimento de presentes</h3>
              <p className="text-gray-400 text-sm mb-6 max-w-xl">Gerencie sua conta Mercado Pago para receber as contribuições dos seus convidados.</p>
              <div className="border border-white/10 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h4 className="text-sm font-medium">Mercado Pago</h4>
                  <Skeleton className="h-4 w-28 !bg-[#363636]" />
                </div>
                <Skeleton className="h-11 w-48 max-w-full !bg-[#363636]" />
              </div>
            </section>
          </div>
        </main>
      </div>
    )
  }

  if (!formando) {
    return (
      <div className="min-h-screen bg-[#111111] flex items-center justify-center p-6">
        <p className="text-red-400">
          {error || 'Cadastro não encontrado.'}
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col md:flex-row">

      <PainelSidebar
        area="formando"
        onLogout={handleLogout} />

      <main className="flex-1 min-w-0 p-5 sm:p-8 md:p-10">

        <div className="mb-10">
          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">
            Painel individual
          </p>

          <h2 className="text-white text-3xl sm:text-4xl font-serif">
            Bem-vindo(a), {formando.nome}
          </h2>

          <p className="text-gray-400 text-sm mt-3">
            Gerencie suas informações e sua lista de presentes.
          </p>
        </div>

        {error && (
          <p className="text-red-400 mb-6">{error}</p>
        )}

        <section className="border border-[#c5a46d]/20 bg-[#181818] p-5 sm:p-8">

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">

            <img
              src={formando.foto_url}
              alt={`Foto de ${formando.nome}`}
              className="w-32 h-32 rounded-full object-cover border-2 border-[#c5a46d]/40"
            />

            <div className="text-center sm:text-left">
              <h3 className="text-2xl font-serif text-[#c5a46d]">
                {formando.nome}
              </h3>

              <p className="text-gray-300 mt-2">
                {formando.curso}
              </p>

              {formando.mensagem && (
                <p className="text-gray-400 text-sm mt-4 max-w-xl">
                  {formando.mensagem}
                </p>
              )}
            </div>

          </div>

        </section>


        <section className="mt-8 border border-[#c5a46d]/20 bg-[#181818] p-6 sm:p-8">

          <p className="text-[#c5a46d] uppercase tracking-[0.3em] text-xs mb-3">
            Financeiro
          </p>

          <h3 className="text-xl font-serif mb-3">
            Recebimento de presentes
          </h3>

          <p className="text-gray-400 text-sm mb-6 max-w-xl">
            Gerencie sua conta Mercado Pago para receber as
            contribuições dos seus convidados.
          </p>

          {mpAviso && (
            <p className="mb-4 text-sm text-green-400" role="status">
              {mpAviso}
            </p>
          )}

          {mpErro && (
            <p className="mb-4 text-sm text-red-400" role="alert">
              {mpErro}
            </p>
          )}

          <div className="border border-white/10 p-5">

            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">

              <h4 className="text-sm font-medium">
                Mercado Pago
              </h4>

              {mpLoading ? (
                <div role="status">
                  <span className="sr-only">Verificando conexão com o Mercado Pago...</span>
                  <Skeleton className="h-4 w-28 !bg-[#363636]" />
                </div>
              ) : mpConectado ? (
                <span className="flex items-center gap-2 text-xs text-green-400">
                  <span className="w-2 h-2 rounded-full bg-green-400" />
                  Conta conectada
                </span>
              ) : mpErro ? (
                <span className="text-xs text-gray-400">
                  Status indisponível
                </span>
              ) : (
                <span className="flex items-center gap-2 text-xs text-gray-400">
                  <span className="w-2 h-2 rounded-full bg-gray-500" />
                  Não conectado
                </span>
              )}

            </div>

            {mpLoading && (
              <Skeleton className="h-11 w-48 max-w-full !bg-[#363636]" />
            )}

            {!mpLoading && mpConectado && (
              <div>
                <p className="text-gray-400 text-sm mb-5">
                  Sua conta Mercado Pago está vinculada à plataforma.
                </p>

                <button
                  onClick={() => setConfirmarDesconexao(true)}
                  className="border border-red-500/40 px-5 py-3
      text-sm text-red-400 hover:bg-red-500/10 transition"
                >
                  Desconectar conta
                </button>
              </div>
            )}

            {!mpLoading && !mpConectado && (
              <button
                onClick={handleConectarMercadoPago}
                disabled={conectandoMP}
                className="border border-[#c5a46d]/50 px-5 py-3
        text-sm text-[#d7ba85] hover:bg-[#c5a46d]
        hover:text-[#111111] transition disabled:opacity-50"
              >
                {conectandoMP
                  ? 'Conectando...'
                  : 'Conectar Mercado Pago'}
              </button>
            )}
          </div>
        </section>

        {confirmarDesconexao && (
          <div className="fixed inset-0 z-50 flex items-center
    justify-center bg-black/70 backdrop-blur-sm p-4">

            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-desconexao"
              className="w-full max-w-md bg-[#181818]
      border border-[#c5a46d]/30 p-6 sm:p-8 shadow-2xl"
            >

              <h3
                id="titulo-desconexao"
                className="text-xl font-serif text-[#c5a46d] mb-4"
              >
                Desconectar Mercado Pago?
              </h3>

              <p className="text-gray-400 text-sm leading-relaxed mb-6">
                Você precisará conectar uma conta novamente
                para receber novas contribuições.
                Seus presentes e seu histórico serão preservados.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">

                <button
                  onClick={() => setConfirmarDesconexao(false)}
                  disabled={desconectandoMP}
                  className="flex-1 border border-white/20
          px-4 py-3 text-sm text-gray-300
          hover:bg-white/5 transition disabled:opacity-50"
                >
                  Cancelar
                </button>

                <button
                  onClick={handleDesconectarMercadoPago}
                  disabled={desconectandoMP}
                  className="flex-1 border border-red-500/50
          px-4 py-3 text-sm text-red-400
          hover:bg-red-500/10 transition disabled:opacity-50"
                >
                  {desconectandoMP
                    ? 'Desconectando...'
                    : 'Desconectar'}
                </button>

              </div>

            </div>

          </div>
        )}


      </main>
    </div>
  )
}