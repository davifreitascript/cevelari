import { useGoogleLoginLoading } from '../hooks/useGoogleLoginLoading'
import { useEffect, useState, type SyntheticEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import GoogleLoginButton from '../components/GoogleLoginButton'
import PasswordInput from '../components/PasswordInput'

export default function FormandoLogin() {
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
  const [googleLoading, setGoogleLoading] = useGoogleLoginLoading()

  const verificando =
    authLoading ||
    adminLoading ||
    formandoLoading ||
    mfaLoading

  const bloqueado =
    loading || googleLoading || verificando

  const acessoNegado =
    !verificando && !!session && !isAdmin && !isFormando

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
      await signInWithGoogle('formando')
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
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Área do formando
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Minha conta
          </h1>

          <p className="text-gray-400 text-sm">
            Acesse sua conta para gerenciar sua lista de presentes.
          </p>
        </div>

        <div className="border border-[#c5a46d]/30 rounded-xl p-6 sm:p-8 bg-[#181818]">

          {verificando || (session && (isAdmin || isFormando)) ? (
            <p className="text-gray-400 text-sm text-center py-6">
              Verificando acesso...
            </p>
          ) : acessoNegado ? (
            <div className="space-y-5 text-center">

              <p className="text-red-400 text-sm">
                Esta conta não está vinculada a um formando cadastrado.
              </p>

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
                    htmlFor="formando-email"
                    className="block text-gray-300 text-sm mb-2"
                  >
                    E-mail
                  </label>

                  <input
                    id="formando-email"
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
                    htmlFor="formando-password"
                    className="block text-gray-300 text-sm mb-2"
                  >
                    Senha
                  </label>

                  <PasswordInput
                    id="formando-password"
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