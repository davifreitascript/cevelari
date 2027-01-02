import { mensagemErroAuth } from '../lib/errosAutenticacao'
import { abrirPreferenciasPrivacidade } from '../lib/privacidadePreferencias'
import { useGoogleLoginLoading } from '../hooks/useGoogleLoginLoading'
import MonogramaCelevari from '../components/MonogramaCelevari'
import ThemeToggle from '../components/ThemeToggle'
import './Login.css'
import { useEffect, useState, type SyntheticEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import GoogleLoginButton from '../components/GoogleLoginButton'
import PasswordInput from '../components/PasswordInput'
import { contaVerificada, retornoSeguro, CHAVE_RETORNO } from '../lib/acessoSite'

export default function Login() {
  const {
    signIn,
    signInWithGoogle,
    signOut,
    session,
    isAdmin,
    isModerador,
    moderadorLoading,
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
  const location = useLocation()
  const retorno = retornoSeguro(new URLSearchParams(location.search).get('retorno'))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useGoogleLoginLoading()

  const verificando =
    authLoading ||
    adminLoading || moderadorLoading ||
    formandoLoading ||
    mfaLoading

  const bloqueado =
    loading || googleLoading || verificando

  const acessoNegado =
    !verificando && !!session && !contaVerificada(session)

  useEffect(() => {
    if (verificando || !session) return

    if (!contaVerificada(session)) return

    let destino = retorno
    try {
      destino ??= retornoSeguro(sessionStorage.getItem(CHAVE_RETORNO))
      sessionStorage.removeItem(CHAVE_RETORNO)
    } catch { /* armazenamento indisponível */ }
    if (!isAdmin && !isModerador && !isFormando) {
      navigate(destino ?? '/', { replace: true })
      return
    }

    if (mfaErro || (mfaConfigurado && !mfaVerificado)) {
      navigate('/verificar-2fa', { replace: true })
      return
    }

    if (isAdmin) {
      navigate('/admin', { replace: true })
      return
    }

    if (isModerador) { navigate('/moderador', { replace: true }); return }
    if (isFormando) {
      navigate('/formando/painel', { replace: true })
    }
  }, [
    session,
    isAdmin,
    isModerador,
    isFormando,
    verificando,
    mfaErro,
    mfaConfigurado,
    mfaVerificado,
    navigate,
    retorno,
  ])

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    if (bloqueado) return

    setError('')
    setLoading(true)

    try {
      await signIn(email.trim(), password)
    } catch (error) {
      setError(mensagemErroAuth(error, 'login'))
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin() {
    if (bloqueado) return

    setError('')
    setGoogleLoading(true)

    try {
      if (retorno) { try { sessionStorage.setItem(CHAVE_RETORNO, retorno) } catch { /* opcional */ } }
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
      sessionStorage.removeItem(CHAVE_RETORNO)
    } catch { /* opcional */ }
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
    <main className="cv-login">
      <header className="cv-login-header">
        <span aria-hidden="true" />
        <Link to="/" className="cv-login-brand" aria-label="Celevari, início"><span className="cv-marca"><MonogramaCelevari className="cv-login-monograma" /><span className="cv-login-wordmark">Celevari<span>.</span></span></span></Link>
        <ThemeToggle />
      </header>

      <div className="cv-login-stage">
        <section className="cv-login-card" aria-labelledby="login-heading">
          <div className="cv-login-intro">
            <h1 id="login-heading">Acesse sua conta</h1>
            <p>Entre para acessar a Celevari.</p>
          </div>
          <div className="cv-login-content">
          {location.state?.contaExcluida===true&&!session&&<p role="status" className="text-sm text-center mb-4">Sua conta foi excluída com sucesso.</p>}
          {verificando || (session && contaVerificada(session)) ? (
            <p role="status" className="text-gray-400 text-sm text-center py-6">
              Verificando acesso...
            </p>
          ) : acessoNegado ? (
            <div className="space-y-4 text-center">

              <p className="text-sm text-gray-300" role="status">Confirme o e-mail da sua conta antes de acessar a Celevari.</p>

              <p className="text-gray-400 text-sm break-all">
                {session?.user.email}
              </p>

              <button
                type="button"
                onClick={handleTrocarConta}
                disabled={loading}
                className="cv-login-secondary w-full disabled:opacity-50"
              >
                {loading ? 'Saindo...' : 'Entrar com outra conta'}
              </button>

              {error && (
                <p role="alert" className="cv-login-error">
                  {error}
                </p>
              )}

            </div>
          ) : (
            <>
              <form onSubmit={handleSubmit} className="cv-login-form">

                <div>
                  <label
                    htmlFor="login-email"
                    className="cv-login-label"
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
                    className="cv-login-input"
                    placeholder="Seu e-mail"
                  />
                </div>

                <div>
                  <div className="cv-login-password-label">
                    <label htmlFor="login-password" className="cv-login-label">Senha</label>
                    <Link to="/esqueci-senha?area=formando" className="cv-login-link cv-login-forgot">Esqueci minha senha</Link>
                  </div>

                  <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    required
                    disabled={bloqueado}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Sua senha"
                    className="cv-login-input"
                  />
                </div>

                {error && (
                  <p role="alert" className="cv-login-error">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={bloqueado}
                  className="cv-login-submit"
                >
                  {loading ? 'Entrando...' : 'Entrar'}
                </button>

              </form>

              <div className="cv-login-divider"><span>ou</span></div>

              <div className="cv-login-google"><GoogleLoginButton
                onClick={handleGoogleLogin}
                loading={googleLoading}
                disabled={bloqueado}
              /></div>
              <p className="cv-login-register">
                Ainda não tem conta? <Link to="/criar-conta" onClick={() => { if (retorno) { try { sessionStorage.setItem(CHAVE_RETORNO, retorno) } catch { /* opcional */ } } }} className="cv-login-link font-semibold">Criar conta</Link>
              </p>
              <p className="cv-signup-hint text-center"><Link to="/termos-de-uso" className="underline">Termos de Uso</Link> · <Link to="/politica-de-privacidade" className="underline">Política de Privacidade</Link> · <button type="button" className="underline" onClick={abrirPreferenciasPrivacidade}>Preferências de cookies</button></p>
            </>
          )}

          </div>
        </section>
      </div>
    </main>
  )
}
