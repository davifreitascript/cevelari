import MonogramaCelevari from '../components/MonogramaCelevari'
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
      <main className="min-h-screen bg-[#111111] flex items-center justify-center">
        <p className="text-gray-400 text-sm">
          Verificando segurança da conta...
        </p>
      </main>
    )
  }

  if (!autorizado) return null

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <MonogramaCelevari className="cv-auth-monograma text-[#c5a46d]" />

          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Segurança
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Proteja sua conta
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed">
            Adicione uma camada de segurança à sua
            conta com a autenticação de dois fatores.
          </p>

        </div>

        <div className="border border-[#c5a46d]/30 rounded-xl p-6 sm:p-8 bg-[#181818]">

          {estadoCodigo === 'sucesso' && !animacaoConcluida ? (
            <CodigoVerificacao
              id="codigo-mfa-configuracao-confirmado"
              valor={codigo}
              onChange={alterarCodigo}
              estado="sucesso"
            />
          ) : mfaErro && !aguardandoAnimacao ? (
            <div className="space-y-5 text-center">

              <p className="text-red-400 text-sm">
                Não foi possível verificar a segurança
                da sua conta.
              </p>

              <button
                type="button"
                onClick={atualizarMfa}
                className="w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm"
              >
                Tentar novamente
              </button>

            </div>
          ) : mfaConfigurado && !aguardandoAnimacao ? (
            <div className="space-y-5 text-center">

              <p className="text-green-400 text-lg font-medium">
                Autenticação de dois fatores ativada
              </p>

              <p className="text-gray-400 text-sm">
                {concluido && mfaVerificado
                  ? 'Seu autenticador foi configurado e validado com sucesso.'
                  : 'Sua conta já possui um autenticador configurado.'}
              </p>

              <button
                type="button"
                onClick={() =>
                  navigate(destino, { replace: true })
                }
                className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition"
              >
                Voltar ao painel
              </button>

            </div>
          ) : concluido ? (
            <div className="space-y-5 text-center">

              <p className="text-gray-400 text-sm">
                Aguardando confirmação da configuração.
              </p>

              <button
                type="button"
                onClick={atualizarMfa}
                className="w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm"
              >
                Atualizar verificação
              </button>

            </div>
          ) : !autenticador ? (
            <div className="space-y-6">

              <p className="text-gray-400 text-sm leading-relaxed">
                Para continuar, instale um aplicativo
                autenticador, como Google Authenticator
                ou Microsoft Authenticator.
              </p>

              <button
                type="button"
                onClick={gerarAutenticador}
                disabled={loading || aguardandoAnimacao}
                className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50"
              >
                {loading
                  ? 'Preparando...'
                  : 'Configurar autenticação'}
              </button>

            </div>
          ) : (
            <div className="space-y-6">

              <div>
                <h2 className="text-[#c5a46d] text-sm font-medium mb-3">
                  01 — Configure seu autenticador
                </h2>

                <p className="text-gray-400 text-sm mb-5">
                  Escaneie o QR Code com seu aplicativo
                  autenticador.
                </p>

                <div className="flex justify-center">
                  <div className="bg-white p-4 rounded-sm">
                    <img
                      src={autenticador.qrCode}
                      alt="QR Code para configuração do autenticador"
                      className="w-44 h-44"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">

                <p className="text-gray-400 text-xs text-center">
                  Não consegue escanear? Utilize a chave manual.
                </p>

                <div className="bg-[#222222] border border-gray-700 p-3">
                  <p className="text-[#c5a46d] text-xs font-mono break-all text-center select-all">
                    {autenticador.secret}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={copiarChave}
                  disabled={loading || aguardandoAnimacao}
                  className="w-full text-[#c5a46d] text-xs hover:text-white transition"
                >
                  {copiado ? 'Chave copiada' : 'Copiar chave'}
                </button>

                <p className="text-gray-500 text-xs text-center">
                  Não compartilhe esta chave com ninguém.
                </p>

              </div>

              <div className="border-t border-gray-700 pt-6">

                <h2 className="text-[#c5a46d] text-sm font-medium mb-3">
                  02 — Confirme a configuração
                </h2>

                <p className="text-gray-400 text-sm mb-4">
                  Informe o código de seis dígitos
                  gerado pelo aplicativo.
                </p>

                <form
                  onSubmit={event => {
                    event.preventDefault()
                    void confirmarAutenticador(codigo)
                  }}
                  className="space-y-5"
                >

                  <CodigoVerificacao
                    id="codigo-mfa-configuracao"
                    valor={codigo}
                    onChange={alterarCodigo}
                    estado={estadoCodigo}
                    disabled={loading || aguardandoAnimacao}
                  />

                  <button
                    type="submit"
                    disabled={loading || aguardandoAnimacao || codigo.length !== 6}
                    className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading
                      ? 'Verificando...'
                      : 'Ativar autenticação'}
                  </button>

                </form>

              </div>

            </div>
          )}

          {erro && (
            <p
              role="alert"
              className="text-red-400 text-sm text-center mt-5"
            >
              {erro}
            </p>
          )}

        </div>

        {((!mfaConfigurado && !concluido) || estadoCodigo === 'validando') && (
          <div className="text-center mt-8">

            <button
              type="button"
              onClick={cancelarConfiguracao}
              disabled={loading || aguardandoAnimacao}
              className="text-gray-400 text-sm hover:text-[#c5a46d] transition disabled:opacity-50"
            >
              Cancelar configuração
            </button>

          </div>
        )}

      </div>
    </main>
  )
}