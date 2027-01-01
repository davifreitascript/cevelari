import { useEffect, useRef, useState } from 'react'
import { supabase, identificarSessao } from '../lib/supabase'
import { AlertCircle, Check, LockKeyhole, Mail, MonitorSmartphone, ShieldCheck, Smartphone } from 'lucide-react'
import '../styles/seguranca-essencial.css'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function SegurancaConta() {
  const { session } = useAuth()
  return <SegurancaContaInterna key={JSON.stringify([identificarSessao(session), session?.user.email ?? ''])} />
}

function SegurancaContaInterna() {
  const {
    session,
    isAdmin,
    isModerador,
    moderadorLoading,
    isFormando,
    adminLoading,
    formandoLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
    atualizarMfa,
  } = useAuth()

  const navigate = useNavigate()

  const verificando =
    adminLoading || moderadorLoading || formandoLoading || mfaLoading
  const acessoSeguranca = isAdmin || isModerador || isFormando
  const mfaPermiteAcao = isModerador ? mfaConfigurado && mfaVerificado : !mfaConfigurado || mfaVerificado
  const area = isAdmin ? 'admin' : isModerador ? 'moderador' : 'formando'

  const identidade = identificarSessao(session)
  const email = session?.user.email ?? ''
  const permitido = !!identidade && !!email && acessoSeguranca &&
    !verificando && !mfaErro && mfaPermiteAcao

  const [aberto, setAberto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erroEnvio, setErroEnvio] = useState('')
  const [ate, setAte] = useState(0)
  const [agora, setAgora] = useState(Date.now)
  const ocupado = useRef(false)
  const [confirmarSessoes, setConfirmarSessoes] = useState(false)
  const [encerrando, setEncerrando] = useState(false)
  const [resultadoSessoes, setResultadoSessoes] = useState('')
  const [erroSessoes, setErroSessoes] = useState('')
  const podeEncerrar = !!identidade && acessoSeguranca &&
    !verificando && !mfaErro && mfaPermiteAcao

  async function encerrarOutrasSessoes() {
    if (!podeEncerrar || !confirmarSessoes || ocupado.current) return
    ocupado.current = true
    setEncerrando(true)
    setResultadoSessoes('')
    setErroSessoes('')
    try {
      const { data, error } = await supabase.auth.getSession()
      if (error || !data.session || identificarSessao(data.session) !== identidade) {
        throw new Error('Sessão alterada')
      }
      // Usa o token da sessão conferida, sem atuar sobre outra conta.
      const resposta = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/auth/v1/logout?scope=others`,
        {
          method: 'POST',
          headers: {
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
            Authorization: `Bearer ${data.session.access_token}`,
          },
        }
      )
      if (!resposta.ok) throw new Error('Logout recusado')
      setResultadoSessoes('Demais sessões revogadas. Sua sessão atual foi preservada.')
      setConfirmarSessoes(false)
    } catch {
      setErroSessoes('Não foi possível confirmar o encerramento. Tente novamente.')
    } finally {
      ocupado.current = false
      setEncerrando(false)
    }
  }

  const segundos = Math.max(0, Math.ceil((ate - agora) / 1000))

  useEffect(() => {
    if (!ate) return
    const timer = window.setInterval(() => setAgora(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [ate])

  async function enviarConfirmacao() {
    if (!permitido || ocupado.current || Date.now() < ate) return
    ocupado.current = true
    setEnviando(true)
    setErroEnvio('')
    setMensagem('')
    try {
      const { data, error } = await supabase.auth.getSession()
      if (error || identificarSessao(data.session) !== identidade ||
          data.session?.user.email !== email) {
        throw new Error('Sessão alterada')
      }
      const { error: erro } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir-senha?area=${area}`,
      })
      if (erro) throw erro
      setMensagem('Solicitação enviada. Confira sua caixa de entrada e o spam.')
    } catch {
      setErroEnvio('Não foi possível confirmar o envio. Aguarde e tente novamente.')
    } finally {
      const instante = Date.now()
      setAgora(instante)
      setAte(instante + 60000)
      ocupado.current = false
      setEnviando(false)
    }
  }

  if (!session) return null

  if (!verificando && !acessoSeguranca) {
    return null
  }

  const confirmacaoEmail = !!session.user.email_confirmed_at
  const mfaAtiva = !verificando && !mfaErro && mfaConfigurado && mfaVerificado
  const mfaPendente = !verificando && !mfaErro && !mfaConfigurado
  const tituloStatus = verificando
    ? 'Verificando segurança da conta'
    : mfaErro
      ? 'Não foi possível consultar a segurança'
      : mfaAtiva
        ? 'Verificação em duas etapas ativa'
        : mfaPendente
          ? 'Ative a verificação em duas etapas'
          : 'Confirme a verificação em duas etapas'
  const descricaoStatus = verificando
    ? 'Aguarde enquanto consultamos seus métodos de acesso.'
    : mfaErro
      ? 'Tente novamente para consultar o status da autenticação.'
      : mfaAtiva
        ? isAdmin || isModerador
          ? 'Proteção obrigatória do acesso da equipe validada nesta sessão.'
          : 'Uma camada extra de proteção para o seu acesso.'
        : mfaPendente
          ? 'Proteja sua conta com um aplicativo autenticador.'
          : 'Valide o segundo fator para proteger o acesso à conta.'

  return (
    <div className="cv-seg-essencial" data-cv-entrada="">
      <section className={`cv-seg-banner ${mfaAtiva ? 'cv-seg-banner--ok' : mfaPendente ? 'cv-seg-banner--aviso' : 'cv-seg-banner--neutro'}`}
        aria-labelledby="cv-seg-status-titulo" aria-live="polite">
        <span className="cv-seg-icone">
          {mfaAtiva ? <ShieldCheck size={23} aria-hidden="true" /> : <AlertCircle size={23} aria-hidden="true" />}
        </span>
        <div className="cv-seg-info">
          <h2 id="cv-seg-status-titulo">{tituloStatus}</h2>
          <p>{descricaoStatus}</p>
        </div>
        {mfaAtiva && <span className="cv-seg-selo cv-seg-selo--ok"><Check size={13} aria-hidden="true" /> Ativa</span>}
        {mfaPendente && <span className="cv-seg-selo cv-seg-selo--aviso">Desativada</span>}
      </section>

      <section aria-labelledby="cv-seg-acesso">
        <h2 className="cv-seg-rotulo" id="cv-seg-acesso">Acesso à conta</h2>
        <div className="cv-seg-grupo">
          <div className="cv-seg-linha">
            <div className="cv-seg-linha-topo">
              <span className="cv-seg-icone"><LockKeyhole size={20} aria-hidden="true" /></span>
              <div className="cv-seg-info">
                <h3>Senha</h3>
                <p>Atualize sua senha de acesso por confirmação de e-mail.</p>
              </div>
              <button type="button" className="cv-seg-acao" disabled={!permitido || encerrando || enviando}
                aria-expanded={aberto} aria-controls="cv-seg-senha" onClick={() => setAberto(!aberto)}>
                {aberto ? 'Fechar' : 'Alterar'}
              </button>
            </div>
            <div className="cv-seg-detalhe" id="cv-seg-senha" hidden={!aberto}>
              <div className="cv-seg-email">
                <p>E-mail cadastrado</p>
                <span>{email || 'Não disponível'}</span>
              </div>
              <p>Após a alteração, será necessário entrar novamente na sua conta.</p>
              <div className="cv-seg-acoes">
                <button type="button" className="cv-seg-acao cv-seg-acao--principal"
                  disabled={!permitido || encerrando || enviando || segundos > 0} onClick={() => void enviarConfirmacao()}>
                  {enviando ? 'Enviando...' : segundos > 0 ? `Aguarde ${segundos}s` : mensagem ? 'Reenviar link' : 'Enviar link de confirmação'}
                </button>
                <button type="button" className="cv-seg-acao" disabled={enviando} onClick={() => setAberto(false)}>
                  {mensagem ? 'Fechar' : 'Cancelar'}
                </button>
              </div>
            </div>
            {mensagem && <p role="status" className="cv-seg-feedback cv-seg-feedback--ok">{mensagem}</p>}
            {erroEnvio && <p role="alert" className="cv-seg-feedback cv-seg-feedback--erro">{erroEnvio}</p>}
            {!email && <p className="cv-seg-feedback">Não há e-mail disponível nesta sessão.</p>}
          </div>

          <div className="cv-seg-linha">
            <div className="cv-seg-linha-topo">
              <span className="cv-seg-icone"><Smartphone size={20} aria-hidden="true" /></span>
              <div className="cv-seg-info">
                <h3>Autenticação em duas etapas</h3>
                <p>{verificando ? 'Consultando o status da autenticação...' : mfaErro ? 'Status indisponível no momento.' : mfaConfigurado ? 'Aplicativo autenticador configurado.' : 'Adicione um aplicativo autenticador à sua conta.'}</p>
              </div>
              {!verificando && (mfaErro ? (
                <button type="button" className="cv-seg-acao" onClick={atualizarMfa}>Tentar novamente</button>
              ) : mfaConfigurado ? (
                mfaVerificado ? <span className="cv-seg-selo cv-seg-selo--ok"><Check size={13} aria-hidden="true" /> Validada</span>
                  : <button type="button" className="cv-seg-acao cv-seg-acao--principal" onClick={() => navigate('/verificar-2fa')}>Verificar</button>
              ) : (
                <button type="button" className="cv-seg-acao cv-seg-acao--principal" onClick={() => navigate('/configurar-2fa')}>Configurar</button>
              ))}
            </div>
            <p className="cv-seg-nota">Nunca compartilhe seus códigos de autenticação ou sua chave secreta com terceiros.</p>
          </div>

          <div className="cv-seg-linha">
            <div className="cv-seg-linha-topo">
              <span className="cv-seg-icone"><Mail size={20} aria-hidden="true" /></span>
              <div className="cv-seg-info">
                <h3>E-mail da conta</h3>
                <p className="cv-seg-endereco">{email || 'Não disponível'}</p>
              </div>
              {email && <span className={`cv-seg-selo ${confirmacaoEmail ? 'cv-seg-selo--ok' : 'cv-seg-selo--aviso'}`}>
                {confirmacaoEmail && <Check size={13} aria-hidden="true" />}{confirmacaoEmail ? 'Verificado' : 'Não verificado'}
              </span>}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="cv-seg-sessoes-titulo">
        <h2 className="cv-seg-rotulo" id="cv-seg-sessoes-titulo">Sessões</h2>
        <div className="cv-seg-grupo">
          <div className="cv-seg-linha">
            <div className="cv-seg-linha-topo">
              <span className="cv-seg-icone"><MonitorSmartphone size={20} aria-hidden="true" /></span>
              <div className="cv-seg-info">
                <h3>Sessões e dispositivos</h3>
                <p>Encerre outros acessos sem sair deste dispositivo.</p>
              </div>
              <button type="button" className="cv-seg-acao" disabled={!podeEncerrar || enviando || encerrando}
                aria-expanded={confirmarSessoes} aria-controls="cv-seg-sessoes"
                onClick={() => { setConfirmarSessoes(!confirmarSessoes); setResultadoSessoes(''); setErroSessoes('') }}>
                {confirmarSessoes ? 'Fechar' : 'Encerrar outras sessões'}
              </button>
            </div>
            <p className="cv-seg-nota">Os tokens de acesso existentes podem permanecer válidos até expirarem.</p>
            <div className="cv-seg-detalhe" id="cv-seg-sessoes" hidden={!confirmarSessoes}>
              <p>Confirma o encerramento das demais sessões?</p>
              <div className="cv-seg-acoes">
                <button type="button" className="cv-seg-acao cv-seg-acao--perigo"
                  disabled={!podeEncerrar || encerrando || enviando} onClick={() => void encerrarOutrasSessoes()}>
                  {encerrando ? 'Encerrando...' : 'Confirmar encerramento'}
                </button>
                <button type="button" className="cv-seg-acao" disabled={encerrando}
                  onClick={() => { setConfirmarSessoes(false); setErroSessoes('') }}>Cancelar</button>
              </div>
            </div>
            {resultadoSessoes && <p role="status" className="cv-seg-feedback cv-seg-feedback--ok">{resultadoSessoes}</p>}
            {erroSessoes && <p role="alert" className="cv-seg-feedback cv-seg-feedback--erro">{erroSessoes}</p>}
          </div>
        </div>
      </section>
    </div>
  )
}
