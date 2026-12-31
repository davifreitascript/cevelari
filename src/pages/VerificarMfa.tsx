import MonogramaCelevari from '../components/MonogramaCelevari'
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import CodigoVerificacao, {
  DURACAO_SUCESSO_CODIGO,
  type EstadoCodigo,
} from '../components/CodigoVerificacao'

export default function VerificarMfa() {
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
    signOut,
  } = useAuth()

  const navigate = useNavigate()

  const [codigo, setCodigo] = useState('')
  const [estadoCodigo, setEstadoCodigo] =
    useState<EstadoCodigo>('normal')
  const [animacaoConcluida, setAnimacaoConcluida] = useState(false)

  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)
  const [recuperacao, setRecuperacao] = useState(false)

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
      void verificarCodigo(valor)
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
      return
    }

    if (mfaErro || aguardandoAnimacao) return

    if (mfaVerificado) {
      navigate(destino, { replace: true })
      return
    }

    if (!mfaConfigurado) {
      navigate('/configurar-2fa', { replace: true })
    }
  }, [
    verificando,
    autorizado,
    mfaErro,
    aguardandoAnimacao,
    mfaConfigurado,
    mfaVerificado,
    destino,
    navigate,
  ])

  async function verificarCodigo(codigoInformado: string) {
    if (
      operacaoEmAndamento.current ||
      verificando ||
      !autorizado ||
      !mfaConfigurado ||
      mfaVerificado ||
      mfaErro ||
      estadoCodigo === 'sucesso' ||
      !/^\d{6}$/.test(codigoInformado)
    ) return

    operacaoEmAndamento.current = true
    setLoading(true)
    setErro('')
    setEstadoCodigo('validando')

    try {
      const { data, error } =
        await supabase.auth.mfa.listFactors()

      if (error) throw error

      const fatores = data.totp.filter(
        (fator) => fator.status === 'verified'
      )

      if (fatores.length !== 1) {
        setEstadoCodigo('normal')
        setErro(
          'Não foi possível identificar um único autenticador. Entre em contato com o suporte.'
        )
        return
      }

      const { error: erroVerificacao } =
        await supabase.auth.mfa.challengeAndVerify({
          factorId: fatores[0].id,
          code: codigoInformado,
        })

      if (erroVerificacao) {
        throw erroVerificacao
      }

      setEstadoCodigo('sucesso')
      atualizarMfa()

    } catch {
      setEstadoCodigo('erro')

      setErro(
        'Não foi possível validar o código. Confira seu autenticador e tente novamente.'
      )
    } finally {
      operacaoEmAndamento.current = false
      setLoading(false)
    }
  }

  async function sairDaConta() {
    if (operacaoEmAndamento.current || aguardandoAnimacao) return

    operacaoEmAndamento.current = true
    setLoading(true)
    setErro('')

    try {
      await signOut()

      navigate('/login', {
        replace: true,
      })
    } catch {
      setErro('Não foi possível encerrar a sessão.')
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

  if (
    !mfaErro &&
    !aguardandoAnimacao &&
    (mfaVerificado || !mfaConfigurado)
  ) return null

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">

      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <MonogramaCelevari className="cv-auth-monograma text-[#c5a46d]" />

          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Verificação de segurança
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Confirme sua identidade
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed">
            Informe o código de segurança gerado
            pelo seu aplicativo autenticador.
          </p>

        </div>

        <div className="border border-[#c5a46d]/30 rounded-xl p-6 sm:p-8 bg-[#181818]">

          {mfaErro && !aguardandoAnimacao ? (

            <div className="space-y-5 text-center">

              <p className="text-red-400 text-sm">
                Não foi possível verificar a
                segurança da sua conta.
              </p>

              <button
                type="button"
                onClick={atualizarMfa}
                className="w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm"
              >
                Tentar novamente
              </button>

            </div>

          ) : estadoCodigo === 'sucesso' && animacaoConcluida ? (
            <div className="space-y-5 text-center">
              <p role="status" className="text-green-400 text-sm">
                Código confirmado. Aguardando a atualização da sua sessão.
              </p>

              <button
                type="button"
                onClick={atualizarMfa}
                className="w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm"
              >
                Atualizar verificação
              </button>
            </div>
          ) : (

            <>

              <form
                onSubmit={event => {
                  event.preventDefault()
                  void verificarCodigo(codigo)
                }}
                className="space-y-6"
              >

                <div>

                  <label
                    htmlFor="codigo-mfa"
                    className="block text-gray-300 text-sm mb-3"
                  >
                    Código de autenticação
                  </label>

                  <CodigoVerificacao
                    id="codigo-mfa"
                    valor={codigo}
                    onChange={alterarCodigo}
                    estado={estadoCodigo}
                    disabled={loading || aguardandoAnimacao}
                  />

                </div>

                <button
                  type="submit"
                  disabled={
                    loading || estadoCodigo === 'sucesso' || codigo.length !== 6
                  }
                  className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {estadoCodigo === 'sucesso'
                    ? 'Aguarde...'
                    : loading
                      ? 'Verificando...'
                      : 'Verificar acesso'}
                </button>

                <p className="text-gray-500 text-xs text-center leading-relaxed">
                  Abra seu aplicativo autenticador
                  para consultar o código atual.
                </p>

              </form>

              <div className="border-t border-gray-700 mt-6 pt-6 text-center">

                <button
                  type="button"
                  disabled={loading || aguardandoAnimacao}
                  onClick={() =>
                    setRecuperacao(!recuperacao)
                  }
                  className="text-[#c5a46d] text-sm hover:text-white transition"
                >
                  Não tenho acesso ao autenticador
                </button>

                {recuperacao && (

                  <div className="mt-4 space-y-3">

                    <p className="text-gray-400 text-xs leading-relaxed">
                      Caso tenha perdido o acesso ao
                      seu autenticador, entre em
                      contato com o suporte da Celevari.
                    </p>

                    <a
                      href="mailto:suporte@celevari.com.br"
                      className="text-[#c5a46d] text-xs break-all"
                    >
                      suporte@celevari.com.br
                    </a>

                  </div>

                )}

              </div>

            </>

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

        <div className="text-center mt-8">

          <button
            type="button"
            onClick={sairDaConta}
            disabled={loading || aguardandoAnimacao}
            className="text-gray-400 text-sm hover:text-[#c5a46d] transition disabled:opacity-50"
          >
            Sair da conta
          </button>

        </div>

      </div>

    </main>
  )
}