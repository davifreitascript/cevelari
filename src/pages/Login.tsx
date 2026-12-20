import ThemeToggle from '../components/ThemeToggle'
import { useEffect, useState, type SyntheticEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import GoogleLoginButton from '../components/GoogleLoginButton'
import PasswordInput from '../components/PasswordInput'
import { useSolicitacaoCadastro } from '../hooks/useSolicitacaoCadastro'

export default function Login() {
  const {
    signIn,
    signInWithGoogle,
    signOut,
    session,
    isAdmin,
    adminLoading,
    isFormando,
    formandoLoading,
    loading: authLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
  } = useAuth()

  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const verificando =
    authLoading ||
    adminLoading ||
    formandoLoading ||
    mfaLoading

  const bloqueado =
    loading || googleLoading || verificando

  const acessoNegado =
    !verificando && !!session && !isAdmin && !isFormando

  const inscricao = useSolicitacaoCadastro(acessoNegado ? session?.user.id ?? null : null)

  useEffect(() => {
    if (verificando || !session) return

    if (!isAdmin && !isFormando) return

    if (mfaErro || (mfaConfigurado && !mfaVerificado)) {
      navigate('/verificar-2fa', { replace: true })
      return
    }

    if (isAdmin) {
      navigate('/admin', { replace: true })
      return
    }

    if (isFormando) {
      navigate('/formando/painel', { replace: true })
    }
  }, [
    session,
    isAdmin,
    isFormando,
    verificando,
    mfaErro,
    mfaConfigurado,
    mfaVerificado,
    navigate,
  ])

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    if (bloqueado) return

    setError('')
    setLoading(true)

    try {
      await signIn(email.trim(), password)
    } catch {
      setError('E-mail ou senha inválidos.')
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin() {
    if (bloqueado) return

    setError('')
    setGoogleLoading(true)

    try {
      await signInWithGoogle()
    } catch {
      setError('Não foi possível entrar com o Google.')
      setGoogleLoading(false)
    }
  }

  async function handleTrocarConta() {
    setError('')
    setLoading(true)

    try {
      await signOut()
      setPassword('')
      setGoogleLoading(false)
    } catch {
      setError('Não foi possível encerrar a sessão.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-16 relative">
      <div className="absolute right-3 top-3"><ThemeToggle /></div>
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Celevari
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Acesse sua conta
          </h1>

          <p className="text-gray-400 text-sm">
            Entre para acessar sua área exclusiva.
          </p>
        </div>

        <div className="border border-[#c5a46d]/30 rounded-sm p-6 sm:p-8 bg-[#181818]">

          {verificando || (session && (isAdmin || isFormando)) ? (
            <p className="text-gray-400 text-sm text-center py-6">
              Verificando acesso...
            </p>
          ) : acessoNegado ? (
            <div className="space-y-5 text-center">

              <p className="text-sm text-gray-300" role="status">
                {inscricao.carregando ? 'Verificando sua inscrição…' : inscricao.erro ? 'Não foi possível consultar seu cadastro.' :
                  inscricao.status === 'pendente' ? 'Sua solicitação está aguardando aprovação. O painel será liberado após a análise da administração.' :
                  inscricao.status === 'recusado' ? 'Sua solicitação de cadastro foi recusada. Entre em contato com a administração.' :
                  inscricao.status === 'aprovado' ? 'A conta foi aprovada anteriormente. Atualize o acesso; se continuar bloqueado, contate a administração.' :
                  'Complete seu cadastro para solicitar acesso como formando.'}
              </p>
              {!inscricao.carregando && !inscricao.erro && (!inscricao.status || inscricao.status === 'aguardando_confirmacao') &&
                <Link to="/criar-conta" className="block rounded-lg bg-[#c5a46d] px-4 py-3 text-sm font-semibold text-[#111111]">Completar cadastro</Link>}
              {(inscricao.erro || inscricao.status === 'pendente' || inscricao.status === 'aprovado') &&
                <button type="button" className="text-sm text-[#c5a46d] underline" onClick={() => window.location.reload()}>Atualizar acesso</button>}

              <p className="text-gray-400 text-sm break-all">
                {session?.user.email}
              </p>

              <button
                type="button"
                onClick={handleTrocarConta}
                disabled={loading}
                className="w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm hover:bg-[#c5a46d]/10 transition disabled:opacity-50"
              >
                {loading ? 'Saindo...' : 'Entrar com outra conta'}
              </button>

              {error && (
                <p role="alert" className="text-red-400 text-sm">
                  {error}
                </p>
              )}

            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="space-y-6">

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-gray-300 text-sm mb-2"
                  >
                    E-mail
                  </label>

                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={bloqueado}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="w-full bg-[#222222] border border-gray-700 text-white px-4 py-3 outline-none focus:border-[#c5a46d]"
                    placeholder="Seu e-mail"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-gray-300 text-sm mb-2"
                  >
                    Senha
                  </label>

                  <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    required
                    disabled={bloqueado}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Sua senha"
                  />
                </div>

                <div className="flex justify-end mt-3">
                  <Link
                    to="/esqueci-senha?area=formando"
                    className="text-xs text-gray-400 hover:text-[#c5a46d] transition"
                  >
                    Esqueci minha senha
                  </Link>
                </div>

                {error && (
                  <p role="alert" className="text-red-400 text-sm">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={bloqueado}
                  className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Entrando...' : 'Entrar'}
                </button>

              </form>

              <div className="flex items-center gap-4 my-6">
                <div className="flex-1 h-px bg-gray-700" />

                <span className="text-gray-500 text-xs">
                  ou
                </span>

                <div className="flex-1 h-px bg-gray-700" />
              </div>

              <GoogleLoginButton
                onClick={handleGoogleLogin}
                loading={googleLoading}
                disabled={bloqueado}
              />
              <p className="mt-6 text-center text-sm text-gray-400">
                Ainda não tem conta? <Link to="/criar-conta" className="font-medium text-[#c5a46d] hover:underline">Criar conta</Link>
              </p>
            </>
          )}

        </div>

        <div className="text-center mt-8">
          <Link
            to="/"
            className="text-gray-400 text-sm hover:text-[#c5a46d] transition"
          >
            Voltar ao site
          </Link>
        </div>

      </div>
    </main>
  )
}