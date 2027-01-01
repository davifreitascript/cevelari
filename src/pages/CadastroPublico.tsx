import { mensagemErroAuth } from '../lib/errosAutenticacao'
import MonogramaCelevari from '../components/MonogramaCelevari'
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { ArrowLeft, CheckCircle2, CircleAlert, Clock3, Mail } from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle'
import './Login.css'
import AceiteLegal from '../components/AceiteLegal'
import { contaVerificada } from '../lib/acessoSite'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { VERSAO_LEGAL } from '../lib/legal'
import { useSolicitacaoCadastro, type StatusCadastro } from '../hooks/useSolicitacaoCadastro'

const campo = 'cv-login-input disabled:opacity-50'
const botao = 'cv-login-submit w-full'
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

export default function CadastroPublico({ formando = false }: { formando?: boolean }) {
  const auth = useAuth()
  // Uma nova identidade recebe uma instância própria do formulário, sem
  // reutilizar dados, resultado ou requisições pendentes de outra conta.
  return <CadastroPublicoFormulario key={auth.session?.user.id ?? 'anonimo'} auth={auth} formando={formando} />
}

function CadastroPublicoFormulario({ auth, formando }: { auth: ReturnType<typeof useAuth>; formando: boolean }) {
  const { session, loading, isAdmin, isFormando, adminLoading, formandoLoading } = auth
  const usuarioId = session?.user.id ?? null
  const { status, carregando, erro: erroStatus } = useSolicitacaoCadastro(formando ? usuarioId : null)
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [curso, setCurso] = useState('')
  const [ciencia, setCiencia] = useState(false)
  const [aceite, setAceite] = useState(false)
  const [token, setToken] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [resultado, setResultado] = useState<StatusCadastro | null>(null)
  const enviandoRef = useRef(false)
  const turnstile = useRef<TurnstileInstance>(null)

  async function enviarEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (enviandoRef.current || !token || !ciencia) return
    enviandoRef.current = true
    setEnviando(true)
    setErro('')
    try {
      const { data, error } = await supabase.functions.invoke('iniciar-cadastro-publico', {
        body: { email: email.trim(), turnstile_token: token, ciencia_privacidade: ciencia },
      })
      if (error) throw error
      if (!data?.sucesso) throw new Error('Falha ao solicitar cadastro')
      setEnviado(true)
    } catch (error) {
      let mensagem = 'Não foi possível enviar a confirmação. Tente novamente.'
      if (error instanceof FunctionsHttpError) {
        const resposta = await error.context.json().catch(() => null)
        if (typeof resposta?.mensagem === 'string') mensagem = resposta.mensagem
      }
      setErro(mensagem)
    } finally {
      setToken('')
      turnstile.current?.reset()
      setEnviando(false)
      enviandoRef.current = false
    }
  }

  async function solicitar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (enviandoRef.current || !aceite || !usuarioId) return
    enviandoRef.current = true
    setEnviando(true)
    setErro('')
    try {
      const { data, error } = await supabase.rpc('solicitar_cadastro_formando', {
        p_nome: nome.trim(), p_curso: curso.trim(),
        p_termos: VERSAO_LEGAL, p_privacidade: VERSAO_LEGAL, p_aceite: aceite,
      })
      if (error) {
        if (error.message.includes('EMAIL_NAO_CONFIRMADO')) {
          setErro('Confirme o e-mail da sua conta antes de continuar.')
          return
        }
        if (error.message.includes('CADASTRO_EXISTENTE')) {
          setErro('Já existe um cadastro associado a esta conta ou e-mail. Entre em contato com a administração.')
          return
        }
        throw error
      }
      if (data === 'pendente' || data === 'recusado' || data === 'aprovado') setResultado(data)
      else throw new Error('Resposta inválida')
    } catch (error) {
      setErro(mensagemErroAuth(error, 'cadastro'))
    } finally {
      setEnviando(false)
      enviandoRef.current = false
    }
  }

  if (!loading && !adminLoading && !formandoLoading && (isAdmin || isFormando)) {
    return <Navigate to="/login" replace />
  }
  if (!loading && !formando && contaVerificada(session)) return <Navigate to="/" replace />
  const atual = resultado ?? status
  const finalizado = atual === 'pendente' || atual === 'recusado' || atual === 'aprovado'
  const verificando = loading || (!!session && (adminLoading || formandoLoading || carregando))

  return (
    <main className="cv-login cv-signup">
      <header className="cv-login-header">
        <Link to="/login" className="cv-login-back" aria-label="Voltar ao login">
          <ArrowLeft size={19} strokeWidth={1.8} aria-hidden="true" />
          <span>Voltar ao login</span>
        </Link>
        <Link to="/" className="cv-login-brand" aria-label="Celevari, início"><span className="cv-marca"><MonogramaCelevari className="cv-login-monograma" /><span className="cv-login-wordmark">Celevari<span>.</span></span></span></Link>
        <ThemeToggle />
      </header>

      <div className="cv-login-stage">
        <section className="cv-login-card" aria-labelledby="cadastro-heading">
          <div className="cv-login-intro">
            <h1 id="cadastro-heading">{formando ? (session ? 'Cadastro de formando' : 'Criar conta de formando') : 'Criar conta'}</h1>
            <p>{formando ? 'O acesso ao painel de formando depende da aprovação da administração.' : 'Confirme seu e-mail e aceite os documentos para acessar a Celevari, sem aprovação administrativa.'}</p>
          </div>
          <div className="cv-login-content">
          {verificando ? <p role="status" className="cv-signup-hint py-5 text-center">Verificando conta…</p>
            : session && !contaVerificada(session) ? <p role="alert" className="cv-login-error">Confirme o e-mail antes de continuar. <Link to="/login" className="underline">Voltar ao login</Link></p>
            : session && erroStatus ? <p role="alert" className="cv-login-error">Não foi possível verificar sua inscrição. <button type="button" className="underline" onClick={() => window.location.reload()}>Tentar novamente</button>.</p>
            : session && finalizado ? <div className="space-y-3 text-center">
                {atual === 'pendente' ? <Clock3 className="cv-signup-icon" size={30} aria-hidden /> : atual === 'recusado' ? <CircleAlert className="cv-signup-icon cv-signup-icon-error" size={30} aria-hidden /> : <CheckCircle2 className="cv-signup-icon" size={30} aria-hidden />}
                <h2 className="cv-signup-status-title">{atual === 'pendente' ? 'Aguardando aprovação' : atual === 'recusado' ? 'Solicitação recusada' : 'Solicitação aprovada'}</h2>
                <p className="cv-signup-status-copy">{atual === 'pendente' ? 'Seus dados foram enviados à administração. Consulte o status pelo login quando quiser.' : atual === 'recusado' ? 'Entre em contato com a administração se precisar de ajuda.' : 'Volte ao login para verificar o acesso à sua área.'}</p>
                <Link to="/conta" className="cv-login-link mt-4 inline-block text-sm underline">Voltar à minha conta</Link>
              </div>
            : session ? <form onSubmit={solicitar} className="cv-login-form">
                <p className="cv-signup-hint break-all">{session.user.email}</p>
                <label className="cv-signup-label">Nome completo
                  <input required minLength={2} maxLength={120} autoComplete="name" disabled={enviando} value={nome} onChange={e => setNome(e.target.value)} className={campo} />
                </label>
                <label className="cv-signup-label">Curso
                  <input required minLength={2} maxLength={120} disabled={enviando} value={curso} onChange={e => setCurso(e.target.value)} className={campo} />
                </label>
                <div className="cv-signup-legal"><AceiteLegal escuro checked={aceite} onChange={setAceite} disabled={enviando} /></div>
                {erro && <p role="alert" className="cv-login-error">{erro}</p>}
                <button type="submit" disabled={enviando || !aceite} className={botao}>{enviando ? 'Enviando…' : 'Solicitar aprovação'}</button>
              </form>
            : enviado ? <div className="space-y-4 text-center">
                <Mail className="cv-signup-icon" size={30} aria-hidden />
                <h2 className="cv-signup-status-title">Confira seu e-mail</h2>
                <p className="cv-signup-status-copy">Se o endereço puder ser cadastrado, você receberá um link para confirmar o e-mail e definir sua senha. Depois, entre na sua conta.</p>
                <p className="cv-signup-hint">Verifique também a caixa de spam. Se já tiver conta, entre ou recupere sua senha.</p>
                <Link to="/login" className="cv-login-link inline-block text-sm underline">Ir para o login</Link>
              </div>
            : <form onSubmit={enviarEmail} className="cv-login-form">
                <label className="cv-signup-label">E-mail
                  <input type="email" autoComplete="email" required maxLength={254} disabled={enviando} value={email} onChange={e => setEmail(e.target.value)} className={campo} placeholder="seuemail@exemplo.com" />
                </label>
                <p className="cv-signup-hint">Enviaremos um link de confirmação para você definir sua senha com segurança.</p>
                <label className="cv-signup-consent">
                  <input type="checkbox" required checked={ciencia} disabled={enviando} onChange={e => setCiencia(e.target.checked)} className="mt-1 accent-[#a1844f]" />
                  <span>Declaro ciência da <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="cv-login-link underline">Política de Privacidade</a>.</span>
                </label>
                {siteKey ? <div className="cv-signup-turnstile">
                  <Turnstile ref={turnstile} siteKey={siteKey} options={{ action: 'cadastro-publico', theme: 'auto', size: 'flexible' }}
                    onSuccess={setToken} onExpire={() => setToken('')} onError={() => setToken('')} />
                </div> : <p role="alert" className="cv-login-error">A verificação de segurança está temporariamente indisponível.</p>}
                {erro && <p role="alert" className="cv-login-error">{erro}</p>}
                <button type="submit" className={botao} disabled={enviando || !token || !ciencia}>{enviando ? 'Enviando…' : 'Continuar'}</button>
              </form>}
            {!verificando && !session && !enviado && (
              <p className="cv-login-register">
                Já tem conta? <Link to={formando ? "/login?retorno=%2Fcadastro-formando" : "/login"} className="cv-login-link font-semibold">Entrar</Link>
                {!formando && <><span> · </span><Link to="/cadastro-formando" className="cv-login-link font-semibold">Sou formando</Link></>}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
