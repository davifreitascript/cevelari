import { useGoogleLoginLoading } from '../hooks/useGoogleLoginLoading'
import MonogramaCelevari from '../components/MonogramaCelevari'
import ThemeToggle from '../components/ThemeToggle'
import { ArrowLeft } from 'lucide-react'
import './Login.css'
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
    <main className="cv-login">
      <header className="cv-login-header">
        <Link to="/" className="cv-login-back" aria-label="Voltar ao site">
          <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
          <span>Voltar ao site</span>
        </Link>
        <Link to="/" className="cv-login-brand" aria-label="Celevari, início"><span className="cv-marca"><MonogramaCelevari className="cv-login-monograma" /><span className="cv-login-wordmark">Celevari<span>.</span></span></span></Link>
        <ThemeToggle />
      </header>

      <div className="cv-login-stage">
        <section className="cv-login-card" aria-labelledby="login-heading">
          <div className="cv-login-intro">
            <h1 id="login-heading">Acesse sua conta</h1>
            <p>Entre para acessar sua área exclusiva.</p>
          </div>
          <div className="cv-login-content">
          {verificando || (session && (isAdmin || isFormando)) ? (
            <p role="status" className="text-gray-400 text-sm text-center py-6">
              Verificando acesso...
            </p>
          ) : acessoNegado ? (
            <div className="space-y-4 text-center">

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
                Ainda não tem conta? <Link to="/criar-conta" className="cv-login-link font-semibold">Criar conta</Link>
              </p>
            </>
          )}

          </div>
        </section>
      </div>
    </main>
  )
}
