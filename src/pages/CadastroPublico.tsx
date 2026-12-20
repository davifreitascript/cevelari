import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { CheckCircle2, Clock3, Mail } from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle'
import AceiteLegal from '../components/AceiteLegal'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { VERSAO_LEGAL } from '../lib/legal'
import { useSolicitacaoCadastro, type StatusCadastro } from '../hooks/useSolicitacaoCadastro'

const campo = 'w-full rounded-lg border border-white/15 bg-[#222222] px-4 py-3 text-white text-sm outline-none focus:border-[#c5a46d] disabled:opacity-50'
const botao = 'w-full rounded-lg bg-[#c5a46d] py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#d7ba85] disabled:opacity-50'
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

export default function CadastroPublico() {
  const auth = useAuth()
  // Uma nova identidade recebe uma instância própria do formulário, sem
  // reutilizar dados, resultado ou requisições pendentes de outra conta.
  return <CadastroPublicoFormulario key={auth.session?.user.id ?? 'anonimo'} auth={auth} />
}

function CadastroPublicoFormulario({ auth }: { auth: ReturnType<typeof useAuth> }) {
  const { session, loading, isAdmin, isFormando, adminLoading, formandoLoading } = auth
  const usuarioId = session?.user.id ?? null
  const { status, carregando, erro: erroStatus } = useSolicitacaoCadastro(usuarioId)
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
    } catch {
      setErro('Não foi possível enviar sua inscrição. Verifique os dados e tente novamente.')
    } finally {
      setEnviando(false)
      enviandoRef.current = false
    }
  }

  if (!loading && !adminLoading && !formandoLoading && (isAdmin || isFormando)) {
    return <Navigate to="/login" replace />
  }
  const atual = resultado ?? status
  const finalizado = atual === 'pendente' || atual === 'recusado' || atual === 'aprovado'
  const verificando = loading || (!!session && (adminLoading || formandoLoading || carregando))

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[#111111] px-4 py-16 sm:px-6">
      <div className="absolute right-3 top-3"><ThemeToggle /></div>
      <div className="w-full max-w-md">
        <header className="mb-7 text-center">
          <Link to="/" className="text-xs uppercase tracking-[0.28em] text-[#c5a46d]">Celevari</Link>
          <h1 className="mt-4 font-serif text-3xl text-white">{session ? 'Complete seu cadastro' : 'Criar conta'}</h1>
          <p className="mt-3 text-sm text-gray-400">O acesso ao painel depende da aprovação da administração.</p>
        </header>
        <section className="rounded-xl border border-white/15 bg-[#181818] p-5 sm:p-8">
          {verificando ? <p role="status" className="py-5 text-center text-sm text-gray-400">Verificando conta…</p>
            : session && erroStatus ? <p role="alert" className="text-sm text-red-400">Não foi possível verificar sua inscrição. <button type="button" className="underline" onClick={() => window.location.reload()}>Tentar novamente</button>.</p>
            : session && finalizado ? <div className="space-y-3 text-center">
                {atual === 'pendente' ? <Clock3 className="mx-auto text-[#c5a46d]" size={30} aria-hidden /> : <CheckCircle2 className="mx-auto text-[#c5a46d]" size={30} aria-hidden />}
                <h2 className="text-lg font-semibold text-white">{atual === 'pendente' ? 'Aguardando aprovação' : atual === 'recusado' ? 'Solicitação recusada' : 'Solicitação aprovada'}</h2>
                <p className="text-sm leading-6 text-gray-400">{atual === 'pendente' ? 'Seus dados foram enviados à administração. Consulte o status pelo login quando quiser.' : atual === 'recusado' ? 'Entre em contato com a administração se precisar de ajuda.' : 'Volte ao login para verificar o acesso à sua área.'}</p>
                <Link to="/login" className="mt-4 inline-block text-sm text-[#c5a46d] underline">Voltar ao login</Link>
              </div>
            : session ? <form onSubmit={solicitar} className="space-y-4">
                <p className="break-all text-sm text-gray-400">{session.user.email}</p>
                <label className="block text-sm text-gray-300">Nome completo
                  <input required minLength={2} maxLength={120} autoComplete="name" disabled={enviando} value={nome} onChange={e => setNome(e.target.value)} className={campo + ' mt-2'} />
                </label>
                <label className="block text-sm text-gray-300">Curso
                  <input required minLength={2} maxLength={120} disabled={enviando} value={curso} onChange={e => setCurso(e.target.value)} className={campo + ' mt-2'} />
                </label>
                <AceiteLegal escuro checked={aceite} onChange={setAceite} disabled={enviando} />
                {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
                <button type="submit" disabled={enviando || !aceite} className={botao}>{enviando ? 'Enviando…' : 'Solicitar aprovação'}</button>
              </form>
            : enviado ? <div className="space-y-4 text-center">
                <Mail className="mx-auto text-[#c5a46d]" size={30} aria-hidden />
                <h2 className="text-lg font-semibold text-white">Confira seu e-mail</h2>
                <p className="text-sm leading-6 text-gray-400">Se o endereço puder ser cadastrado, você receberá um link para confirmar o e-mail e definir sua senha. Depois, entre para completar o cadastro.</p>
                <p className="text-sm text-gray-400">Verifique também a caixa de spam. Se já tiver conta, entre ou recupere sua senha.</p>
                <Link to="/login" className="inline-block text-sm text-[#c5a46d] underline">Ir para o login</Link>
              </div>
            : <form onSubmit={enviarEmail} className="space-y-4">
                <label className="block text-sm text-gray-300">E-mail
                  <input type="email" autoComplete="email" required maxLength={254} disabled={enviando} value={email} onChange={e => setEmail(e.target.value)} className={campo + ' mt-2'} placeholder="seuemail@exemplo.com" />
                </label>
                <p className="text-xs leading-5 text-gray-400">Enviaremos um link de confirmação para você definir sua senha com segurança.</p>
                <label className="flex items-start gap-2 text-sm text-gray-300">
                  <input type="checkbox" required checked={ciencia} disabled={enviando} onChange={e => setCiencia(e.target.checked)} className="mt-1 accent-[#a1844f]" />
                  <span>Declaro ciência da <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer" className="text-[#c5a46d] underline">Política de Privacidade</a>.</span>
                </label>
                {siteKey ? <div className="overflow-hidden">
                  <Turnstile ref={turnstile} siteKey={siteKey} options={{ action: 'cadastro-publico', theme: 'auto', size: 'flexible' }}
                    onSuccess={setToken} onExpire={() => setToken('')} onError={() => setToken('')} />
                </div> : <p role="alert" className="text-sm text-red-400">A verificação de segurança está temporariamente indisponível.</p>}
                {erro && <p role="alert" className="text-sm text-red-400">{erro}</p>}
                <button type="submit" className={botao} disabled={enviando || !token || !ciencia}>{enviando ? 'Enviando…' : 'Continuar'}</button>
              </form>}
        </section>
        <p className="mt-6 text-center text-sm text-gray-400"><Link to="/login" className="text-[#c5a46d] hover:underline">Já tenho conta / Voltar ao login</Link></p>
      </div>
    </main>
  )
}
