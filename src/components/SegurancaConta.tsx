import { useEffect, useRef, useState } from 'react'
import { supabase, identificarSessao } from '../lib/supabase'
import { LockKeyhole, MonitorSmartphone, LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function SegurancaConta() {
  const { session } = useAuth()
  return <SegurancaContaInterna key={identificarSessao(session) ?? "sem-sessao"} />
}

function SegurancaContaInterna() {
  const {
    session,
    isAdmin,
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
    adminLoading || formandoLoading || mfaLoading

  const identidade = identificarSessao(session)
  const email = session?.user.email ?? ''
  const permitido = !!identidade && !!email && (isAdmin || isFormando) &&
    !verificando && !mfaErro && (!mfaConfigurado || mfaVerificado)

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
  const podeEncerrar = !!identidade && (isAdmin || isFormando) &&
    !verificando && !mfaErro && (!mfaConfigurado || mfaVerificado)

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

  useEffect(() => {
    setAberto(false)
    setMensagem('')
    setErroEnvio('')
  }, [identidade, email])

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
        redirectTo: `${window.location.origin}/redefinir-senha?area=${isAdmin ? 'admin' : 'formando'}`,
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

  if (!verificando && !isAdmin && !isFormando) {
    return null
  }

  return (
    <section className="bg-[#181818] border border-[#c5a46d]/20 rounded-lg p-6">

      <div className="mb-6">

        <h2 className="text-white text-xl font-serif mb-2">
          Segurança da conta
        </h2>

        <p className="text-gray-400 text-sm">
          Gerencie a proteção e a autenticação da sua conta.
        </p>

      </div>

      <div className="border border-gray-700 rounded-md p-5">

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">

          <h3 className="text-white text-sm font-medium">
            Autenticação de dois fatores
          </h3>

          {!verificando && !mfaErro && (
            <span
              className={`text-xs px-3 py-1 rounded-full ${mfaConfigurado
                  ? 'bg-green-500/10 text-green-400'
                  : 'bg-amber-500/10 text-amber-400'
                }`}
            >
              {mfaConfigurado ? 'Ativada' : 'Desativada'}
            </span>
          )}

        </div>

        {verificando ? (

          <p className="text-gray-400 text-sm">
            Verificando segurança da conta...
          </p>

        ) : mfaErro ? (

          <div className="space-y-4">

            <p className="text-red-400 text-sm">
              Não foi possível consultar o status da autenticação.
            </p>

            <button
              type="button"
              onClick={atualizarMfa}
              className="border border-[#c5a46d]/50 text-[#c5a46d] px-5 py-3 text-sm hover:bg-[#c5a46d]/10 transition"
            >
              Tentar novamente
            </button>

          </div>

        ) : mfaConfigurado ? (

          <div className="space-y-4">

            <p className="text-gray-400 text-sm leading-relaxed">
              Sua conta possui um autenticador configurado.
            </p>

            {mfaVerificado ? (

              <p className="text-green-400 text-xs">
                Segundo fator validado nesta sessão.
              </p>

            ) : (

              <button
                type="button"
                onClick={() => navigate('/verificar-2fa')}
                className="w-full sm:w-auto bg-[#c5a46d] text-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition"
              >
                Verificar autenticação
              </button>

            )}

          </div>

        ) : (

          <div className="space-y-5">

            <p className="text-gray-400 text-sm leading-relaxed">
              Adicione uma camada extra de segurança à sua
              conta utilizando um aplicativo autenticador.
            </p>

            <button
              type="button"
              onClick={() => navigate('/configurar-2fa')}
              className="w-full sm:w-auto bg-[#c5a46d] text-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition"
            >
              Configurar autenticação
            </button>

          </div>

        )}

      </div>

      <p className="text-gray-500 text-xs leading-relaxed mt-5">
        Nunca compartilhe seus códigos de autenticação
        ou sua chave secreta com terceiros.
      </p>


      <div className="border border-gray-700 rounded-md p-5 mt-6">

        <div className="flex items-center gap-3 mb-4">
          <LockKeyhole
            size={22}
            strokeWidth={1.7}
            className="text-[#c5a46d]"
          />

          <h3 className="text-white text-sm font-medium">
            Alterar senha
          </h3>
        </div>

        <p className="text-gray-400 text-sm leading-relaxed mb-5">
          Para alterar sua senha com segurança, confirme
          sua identidade através do seu e-mail cadastrado.
        </p>

        {!aberto ? (
          <button type="button" disabled={!permitido || encerrando || enviando}
            onClick={() => setAberto(true)}
            className="w-full sm:w-auto border border-[#c5a46d]/50 text-[#c5a46d] px-5 py-3 text-sm hover:bg-[#c5a46d]/10 transition disabled:opacity-50">
            Alterar minha senha
          </button>
        ) : (
          <div className="space-y-4">
            <div className="bg-[#222222] rounded-md p-4">
              <p className="text-gray-400 text-xs mb-1">E-mail cadastrado</p>
              <p className="text-white text-sm break-all">{email}</p>
            </div>
            <button type="button" disabled={!permitido || encerrando || enviando || segundos > 0}
              onClick={() => void enviarConfirmacao()}
              className="w-full bg-[#c5a46d] text-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed">
              {enviando ? 'Enviando...' : segundos > 0 ? `Aguarde ${segundos}s` : mensagem ? 'Reenviar link' : 'Enviar link de confirmação'}
            </button>
            {mensagem && <p role="status" className="text-green-400 text-sm">{mensagem}</p>}
            {erroEnvio && <p role="alert" className="text-red-400 text-sm">{erroEnvio}</p>}
            <button type="button" disabled={enviando} onClick={() => setAberto(false)}
              className="text-gray-400 text-sm hover:text-white disabled:opacity-50">
              {mensagem ? 'Fechar' : 'Cancelar'}
            </button>
          </div>
        )}
        {!email && <p className="text-gray-400 text-xs mt-3">Não há e-mail disponível nesta sessão.</p>}

        <p className="text-gray-500 text-xs leading-relaxed mt-4">
          Após a alteração, será necessário entrar novamente
          na sua conta.
        </p>

      </div>


      <div className="border border-gray-700 rounded-md p-5 mt-6 space-y-4">
        <div className="flex items-center gap-3">
          <MonitorSmartphone size={22} className="text-[#c5a46d]" aria-hidden="true" />
          <h3 className="text-white text-sm font-medium">Sessões e dispositivos</h3>
        </div>
        <p className="text-gray-400 text-sm">Encerre o acesso dos outros dispositivos sem sair desta sessão.</p>
        <p className="text-gray-500 text-xs">Os tokens de acesso existentes podem permanecer válidos até expirarem.</p>
        {confirmarSessoes ? (
          <div className="space-y-3">
            <p className="text-white text-sm">Confirma o encerramento das demais sessões?</p>
            <button type="button" disabled={!podeEncerrar || encerrando || enviando}
              onClick={() => void encerrarOutrasSessoes()}
              className="w-full bg-red-700 text-white py-3 px-4 text-sm hover:bg-red-800 disabled:opacity-50">
              {encerrando ? 'Encerrando...' : 'Confirmar encerramento'}
            </button>
            <button type="button" disabled={encerrando} onClick={() => { setConfirmarSessoes(false); setErroSessoes('') }}
              className="text-gray-400 text-sm hover:text-white disabled:opacity-50">Cancelar</button>
          </div>
        ) : (
          <button type="button" disabled={!podeEncerrar || enviando || encerrando}
            onClick={() => { setConfirmarSessoes(true); setResultadoSessoes(''); setErroSessoes('') }}
            className="flex items-center justify-center gap-2 w-full sm:w-auto border border-red-400/50 text-red-400 px-5 py-3 text-sm hover:bg-red-400/10 disabled:opacity-50">
            <LogOut size={17} aria-hidden="true" /> Encerrar outras sessões
          </button>
        )}
        {resultadoSessoes && <p role="status" className="text-green-400 text-sm">{resultadoSessoes}</p>}
        {erroSessoes && <p role="alert" className="text-red-400 text-sm">{erroSessoes}</p>}
      </div>
    </section>
  )
}