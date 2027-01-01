import MonogramaCelevari from '../components/MonogramaCelevari'
import { CheckCircle2, Clipboard, LockKeyhole, ShieldCheck, Smartphone } from 'lucide-react'
import '../styles/mfa-essencial.css'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import CodigoVerificacao, {
  DURACAO_SUCESSO_CODIGO,
  type EstadoCodigo,
} from '../components/CodigoVerificacao'

interface Autenticador {
  id: string
  qrCode: string
  secret: string
}

export default function ConfigurarMfa() {
  const {
    session,
    loading: authLoading,
    isAdmin,
    isModerador,
    moderadorLoading,
    adminLoading,
    isFormando,
    formandoLoading,
    mfaLoading,
    mfaConfigurado,
    mfaVerificado,
    mfaErro,
    atualizarMfa,
  } = useAuth()

  const navigate = useNavigate()

  const [autenticador, setAutenticador] =
    useState<Autenticador | null>(null)

  const [codigo, setCodigo] = useState('')
  const [estadoCodigo, setEstadoCodigo] =
    useState<EstadoCodigo>('normal')
  const [animacaoConcluida, setAnimacaoConcluida] = useState(false)

  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [concluido, setConcluido] = useState(false)

  const aguardandoAnimacao =
    estadoCodigo === 'validando' ||
    (estadoCodigo === 'sucesso' && !animacaoConcluida)

  function alterarCodigo(valor: string) {
    if (operacaoEmAndamento.current || aguardandoAnimacao || valor === codigo) return

    setCodigo(valor)
    setEstadoCodigo('normal')
    setErro('')

    // Usa o valor recém-digitado, sem esperar a atualização do estado.
    if (/^\d{6}$/.test(valor)) {
      void confirmarAutenticador(valor)
    }
  }

  useEffect(() => {
    if (estadoCodigo !== 'sucesso') return

    const reduzirMovimento =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const timer = window.setTimeout(() => {
      setCodigo('')
      setAnimacaoConcluida(true)
    }, reduzirMovimento ? 350 : DURACAO_SUCESSO_CODIGO)

    return () => window.clearTimeout(timer)
  }, [estadoCodigo])

  const operacaoEmAndamento = useRef(false)

  const verificando =
    authLoading ||
    adminLoading || moderadorLoading ||
    formandoLoading ||
    mfaLoading

  const autorizado =
    !!session && (isAdmin || isModerador || isFormando)

  const destino = isAdmin
    ? '/admin'
    : isModerador ? '/moderador' : '/formando/painel'

  useEffect(() => {
    if (verificando) return

    if (!autorizado) {
      navigate('/login', { replace: true })
    }
  }, [verificando, autorizado, navigate])

  async function gerarAutenticador() {
    if (
      operacaoEmAndamento.current ||
      verificando ||
      !autorizado ||
      mfaConfigurado ||
      mfaErro ||
      autenticador
    ) return

    operacaoEmAndamento.current = true
    setLoading(true)
    setErro('')

    try {
      const { data: fatores, error: erroFatores } =
        await supabase.auth.mfa.listFactors()

      if (erroFatores) throw erroFatores

      if (
        fatores.all.some(
          (fator) => fator.status === 'verified'
        )
      ) {
        atualizarMfa()
        return
      }

      // Remove configurações TOTP não concluídas.
      for (const fator of fatores.all) {
        if (
          fator.factor_type === 'totp' &&
          fator.status === 'unverified'
        ) {
          const { error } =
            await supabase.auth.mfa.unenroll({
              factorId: fator.id,
            })

          if (error) throw error
        }
      }

      const { data, error } =
        await supabase.auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'Celevari',
          issuer: 'Celevari',
        })

      if (error) throw error

      setAutenticador({
        id: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      })
    } catch {
      console.error('Falha ao configurar MFA.')

      setErro(
        'Não foi possível gerar o autenticador. Tente novamente.'
      )
    } finally {
      operacaoEmAndamento.current = false
      setLoading(false)
    }
  }

  async function confirmarAutenticador(codigoInformado: string) {
    if (
      operacaoEmAndamento.current ||
      !autenticador ||
      !autorizado ||
      verificando ||
      mfaErro ||
      estadoCodigo === 'sucesso' ||
      !/^\d{6}$/.test(codigoInformado)
    ) return

    operacaoEmAndamento.current = true
    setLoading(true)
    setErro('')
    setEstadoCodigo('validando')

    try {
      const { error } =
        await supabase.auth.mfa.challengeAndVerify({
          factorId: autenticador.id,
          code: codigoInformado,
        })

      if (error) throw error

      setAutenticador(null)
      setCopiado(false)
      setEstadoCodigo('sucesso')
      setConcluido(true)

      atualizarMfa()
    } catch {
      setEstadoCodigo('erro')
      setErro(
        'Não foi possível validar o código. Confira o aplicativo e tente novamente.'
      )
    } finally {
      operacaoEmAndamento.current = false
      setLoading(false)
    }
  }

  async function copiarChave() {
    if (!autenticador) return

    try {
      await navigator.clipboard.writeText(
        autenticador.secret
      )

      setCopiado(true)
    } catch {
      setErro('Não foi possível copiar a chave.')
    }
  }

  async function cancelarConfiguracao() {
    if (operacaoEmAndamento.current || aguardandoAnimacao) return

    if (!autenticador) {
      navigate(destino, { replace: true })
      return
    }

    operacaoEmAndamento.current = true
    setLoading(true)
    setErro('')

    try {
      const { error } =
        await supabase.auth.mfa.unenroll({
          factorId: autenticador.id,
        })

      if (error) throw error

      setAutenticador(null)
      setCodigo('')
      setCopiado(false)

      atualizarMfa()

      navigate(destino, { replace: true })
    } catch {
      setErro(
        'Não foi possível cancelar a configuração. Tente novamente.'
      )
    } finally {
      operacaoEmAndamento.current = false
      setLoading(false)
    }
  }

  if (verificando && !aguardandoAnimacao) {
    return (
      <main className="cv-mfa-essencial cv-mfa-carregando">
        <p role="status">Verificando segurança da conta...</p>
      </main>
    )
  }

  if (!autorizado) return null

  return (
    <main className="cv-mfa-essencial">
      <header className="cv-mfa-topo">
        <div className="cv-mfa-marca">
          <span className="cv-mfa-monograma"><MonogramaCelevari /></span>
          <span>celevari</span>
        </div>
        <span className="cv-mfa-contexto">
          <LockKeyhole size={15} aria-hidden="true" />
          Configuração de segurança
        </span>
      </header>

      <div className="cv-mfa-conteudo">
        <div className="cv-mfa-cabecalho">
          <span className="cv-mfa-icone">
            <ShieldCheck size={24} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <h1>Verificação em duas etapas</h1>
          <p>Proteja sua conta com um aplicativo autenticador.</p>
        </div>

        {estadoCodigo === 'sucesso' && !animacaoConcluida ? (
          <section className="cv-mfa-painel cv-mfa-estado" aria-label="Código confirmado">
            <CodigoVerificacao
              id="codigo-mfa-configuracao-confirmado"
              valor={codigo}
              onChange={alterarCodigo}
              estado="sucesso"
            />
          </section>
        ) : mfaErro && !aguardandoAnimacao ? (
          <section className="cv-mfa-painel cv-mfa-estado">
            <p role="alert" className="cv-mfa-erro">Não foi possível verificar a segurança da sua conta.</p>
            <button type="button" onClick={atualizarMfa} className="cv-mfa-acao cv-mfa-acao-secundaria">
              Tentar novamente
            </button>
          </section>
        ) : mfaConfigurado && !aguardandoAnimacao ? (
          <section className="cv-mfa-painel cv-mfa-estado">
            <span className="cv-mfa-confirmado"><CheckCircle2 size={24} aria-hidden="true" /></span>
            <h2>Verificação em duas etapas ativa</h2>
            <p role="status">
              {concluido && mfaVerificado
                ? 'Seu autenticador foi configurado e validado com sucesso.'
                : 'Sua conta já possui um autenticador configurado.'}
            </p>
            <button type="button" onClick={() => navigate(destino, { replace: true })} className="cv-mfa-acao">
              Voltar ao painel
            </button>
          </section>
        ) : concluido ? (
          <section className="cv-mfa-painel cv-mfa-estado">
            <p role="status">Aguardando confirmação da configuração.</p>
            <button type="button" onClick={atualizarMfa} className="cv-mfa-acao cv-mfa-acao-secundaria">
              Atualizar verificação
            </button>
          </section>
        ) : !autenticador ? (
          <section className="cv-mfa-painel cv-mfa-estado">
            <span className="cv-mfa-icone"><Smartphone size={23} aria-hidden="true" /></span>
            <h2>Conecte seu aplicativo autenticador</h2>
            <p>Para continuar, instale um aplicativo como Google Authenticator ou Microsoft Authenticator.</p>
            <button type="button" onClick={gerarAutenticador} disabled={loading || aguardandoAnimacao} className="cv-mfa-acao">
              {loading ? 'Preparando...' : 'Configurar autenticação'}
            </button>
          </section>
        ) : (
          <>
            <section className="cv-mfa-painel cv-mfa-qr" aria-labelledby="cv-mfa-qr-titulo">
              <h2 id="cv-mfa-qr-titulo">Escaneie o QR Code</h2>
              <p>Abra seu aplicativo autenticador e adicione uma conta.</p>
              <div className="cv-mfa-qr-imagem">
                <img
                  src={autenticador.qrCode}
                  alt="QR Code para configuração do autenticador"
                  width={176}
                  height={176}
                />
              </div>
              <details className="cv-mfa-manual">
                <summary>Inserir chave manualmente</summary>
                <div className="cv-mfa-chave">
                  <p>Use esta chave no aplicativo autenticador.</p>
                  <code>{autenticador.secret}</code>
                  <button type="button" onClick={copiarChave} disabled={loading || aguardandoAnimacao}
                    className="cv-mfa-acao cv-mfa-acao-secundaria">
                    <Clipboard size={16} aria-hidden="true" />
                    {copiado ? 'Chave copiada' : 'Copiar chave'}
                  </button>
                  {copiado && <span role="status" className="sr-only">Chave copiada.</span>}
                </div>
              </details>
            </section>

            <form onSubmit={event => {
              event.preventDefault()
              void confirmarAutenticador(codigo)
            }} className="cv-mfa-formulario">
              <div>
                <label htmlFor="codigo-mfa-configuracao">Código de verificação</label>
                <CodigoVerificacao
                  id="codigo-mfa-configuracao"
                  valor={codigo}
                  onChange={alterarCodigo}
                  estado={estadoCodigo}
                  disabled={loading || aguardandoAnimacao}
                />
                <p>Digite os seis dígitos do aplicativo autenticador.</p>
              </div>

              <button type="submit" className="cv-mfa-acao"
                disabled={loading || aguardandoAnimacao || codigo.length !== 6}>
                <ShieldCheck size={17} aria-hidden="true" />
                {loading ? 'Verificando...' : 'Ativar verificação'}
              </button>
            </form>
          </>
        )}

        {erro && <p role="alert" className="cv-mfa-erro cv-mfa-feedback">{erro}</p>}

        <p className="cv-mfa-aviso">
          <LockKeyhole size={15} aria-hidden="true" />
          Nunca compartilhe sua chave nem seus códigos.
        </p>

        {((!mfaConfigurado && !concluido) || estadoCodigo === 'validando') && (
          <div className="cv-mfa-cancelamento">
            <button type="button" onClick={cancelarConfiguracao} disabled={loading || aguardandoAnimacao}
              className="cv-mfa-link">
              Cancelar configuração
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
