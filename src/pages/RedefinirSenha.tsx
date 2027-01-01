import MonogramaCelevari from '../components/MonogramaCelevari'
import RequisitosSenha from '../components/RequisitosSenha'
import { senhaValida, TAMANHO_MINIMO_SENHA } from '../lib/validarSenha'
import { mensagemErroAuth, sessaoAuthIndisponivel } from '../lib/errosAutenticacao'
import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Lock } from 'lucide-react'
import CodigoVerificacao, { DURACAO_SUCESSO_CODIGO, type EstadoCodigo } from '../components/CodigoVerificacao'
import PasswordInput from '../components/PasswordInput'

import {
  supabase,
  obterSessaoRecuperacao,
  identificarSessao,
  atualizarSenhaRecuperacao,
} from '../lib/supabase'

export default function RedefinirSenha() {
  const [searchParams] = useSearchParams()

  const areaParam = searchParams.get('area')
  const area = areaParam === 'admin' || areaParam === 'moderador' ? areaParam : 'formando'

  const [verificando, setVerificando] = useState(true)
  const [sessaoValida, setSessaoValida] = useState(false)
  const [sessaoId, setSessaoId] = useState<string | null>(null)

  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  const [consultaMfa, setConsultaMfa] = useState<{
    sessaoId: string
    revisao: number
    estado: 'necessario' | 'liberado' | 'erro'
    fatorId?: string
  } | null>(null)
  const [codigo, setCodigo] = useState('')
  const [estadoCodigo, setEstadoCodigo] = useState<EstadoCodigo>('normal')
  const [erroMfa, setErroMfa] = useState('')
  const [revisao, setRevisao] = useState(0)
  const ocupado = useRef(false)
  const consultaAtual = sessaoValida && consultaMfa?.sessaoId === sessaoId &&
    consultaMfa.revisao === revisao ? consultaMfa : null
  const mfa = consultaAtual?.estado ?? 'consultando'
  const fatorId = consultaAtual?.fatorId

  const reiniciarMfa = useCallback(() => {
    setCodigo('')
    setEstadoCodigo('normal')
    setErroMfa('')
    setRevisao(v => v + 1)
  }, [])

  async function sessaoRecuperacaoAtual(id: string) {
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session || identificarSessao(data.session) !== id || obterSessaoRecuperacao() !== id) {
      throw { code: 'session_not_found' }
    }
    return data.session
  }

  useEffect(() => {
    let active = true
    if (!sessaoValida || !sessaoId) return
    const id = sessaoId
    async function consultar() {
      try {
        const sessao = await sessaoRecuperacaoAtual(id)
        const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(sessao.access_token)
        if (error) throw error
        await sessaoRecuperacaoAtual(id)
        if (!active) return
        if (data.currentLevel === 'aal2' || (data.currentLevel === 'aal1' && data.nextLevel === 'aal1')) {
          setConsultaMfa({ sessaoId: id, revisao, estado: 'liberado' })
          return
        }
        const fatores = await supabase.auth.mfa.listFactors()
        if (fatores.error) throw fatores.error
        await sessaoRecuperacaoAtual(id)
        if (!active) return
        const totp = fatores.data.totp.filter(f => f.status === 'verified')
        if (totp.length !== 1) throw new Error('Autenticador indisponível.')
        setConsultaMfa({ sessaoId: id, revisao, estado: 'necessario', fatorId: totp[0].id })
      } catch {
        if (active) setConsultaMfa({ sessaoId: id, revisao, estado: 'erro' })
      }
    }
    void consultar()
    return () => { active = false }
  }, [sessaoId, sessaoValida, revisao])

  useEffect(() => {
    if (estadoCodigo !== 'sucesso') return
    const timer = window.setTimeout(() => {
      reiniciarMfa()
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 350 : DURACAO_SUCESSO_CODIGO)
    return () => window.clearTimeout(timer)
  }, [estadoCodigo, reiniciarMfa])

  async function verificarCodigo(valor: string) {
    if (ocupado.current || !sessaoId || !fatorId || mfa !== 'necessario' || estadoCodigo === 'sucesso' || !/^\d{6}$/.test(valor)) return
    ocupado.current = true
    setEstadoCodigo('validando')
    setErroMfa('')
    try {
      await sessaoRecuperacaoAtual(sessaoId)
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: valor })
      if (error) throw error
      await sessaoRecuperacaoAtual(sessaoId)
      const nivel = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (nivel.error || nivel.data.currentLevel !== 'aal2') throw new Error('Segundo fator não confirmado.')
      await sessaoRecuperacaoAtual(sessaoId)
      if (obterSessaoRecuperacao() === sessaoId) setEstadoCodigo('sucesso')
    } catch {
      if (obterSessaoRecuperacao() === sessaoId) {
        setEstadoCodigo('erro')
        setErroMfa('Não foi possível confirmar o código. Confira o autenticador ou solicite um novo link.')
      }
    } finally {
      ocupado.current = false
    }
  }

  useEffect(() => {
    let active = true
    let recuperacaoConfirmada = false
    let identidadeAtual: string | null = null

    function validarRecuperacao(session: Session | null) {
      if (!active) return

      const recuperacaoId = obterSessaoRecuperacao()

      if (
        session &&
        recuperacaoId &&
        identificarSessao(session) === recuperacaoId
      ) {
        recuperacaoConfirmada = true
        if (identidadeAtual !== recuperacaoId) {
          identidadeAtual = recuperacaoId
          reiniciarMfa()
        }
        setSessaoId(recuperacaoId)
        setSessaoValida(true)
        setVerificando(false)
      } else {
        if (identidadeAtual !== null) {
          identidadeAtual = null
          reiniciarMfa()
        }
        setSessaoId(null)
        setSessaoValida(false)
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return

      if (event === 'PASSWORD_RECOVERY') {
        validarRecuperacao(session)
      } else if (recuperacaoConfirmada) {
        validarRecuperacao(session)
      }
    })

    async function verificarRecuperacao() {
      try {
        const { data, error } =
          await supabase.auth.getSession()

        if (!active || recuperacaoConfirmada) return

        if (!error) {
          validarRecuperacao(data.session)
        }
      } catch {
        if (active && !recuperacaoConfirmada) {
          setSessaoValida(false)
        }
      }
    }

    verificarRecuperacao()

    const timeout = window.setTimeout(() => {
      if (active) {
        setVerificando(false)
      }
    }, 3000)

    return () => {
      active = false
      subscription.unsubscribe()
      window.clearTimeout(timeout)
    }
  }, [reiniciarMfa])

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (salvando || ocupado.current || !sessaoValida || mfa !== 'liberado') return

    setErro('')

    if (!senhaValida(senha)) {
      setErro('Sua senha deve atender a todos os requisitos obrigatórios.')
      return
    }

    if (senha !== confirmarSenha) {
      setErro('As senhas não coincidem.')
      return
    }

    ocupado.current = true
    setSalvando(true)

    try {
      const { data, error: erroSessao } =
        await supabase.auth.getSession()

      if (
        erroSessao ||
        !data.session ||
        !sessaoId ||
        identificarSessao(data.session) !== sessaoId ||
        obterSessaoRecuperacao() !== sessaoId
      ) {
        setSessaoValida(false)
        setErro(mensagemErroAuth(erroSessao ?? { code: 'session_not_found' }, 'senha'))
        return
      }

      const logoutOk = await atualizarSenhaRecuperacao(
        data.session,
        sessaoId,
        senha
      )

      setSenha('')
      setConfirmarSenha('')
      setConcluido(true)

      if (!logoutOk) {
        setErro(
          'Sua senha foi alterada, mas não foi possível encerrar a sessão.'
        )
      }
    } catch (error) {
      if (sessaoAuthIndisponivel(error)) setSessaoValida(false)
      setErro(mensagemErroAuth(error, 'senha'))
    } finally {
      ocupado.current = false
      setSalvando(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <MonogramaCelevari className="cv-auth-monograma text-[#c5a46d]" />
          <p className="text-[#c5a46d] uppercase tracking-[0.35em] text-xs mb-4">
            Segurança da conta
          </p>

          <h1 className="text-white text-4xl font-serif mb-3">
            Redefinir senha
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed">
            Crie uma nova senha para acessar sua conta com segurança.
          </p>
        </div>

        <div className="border border-[#c5a46d]/30 rounded-xl p-6 sm:p-8 bg-[#181818]">

          {verificando ? (
            <p className="text-gray-400 text-sm text-center py-6">
              Validando link de recuperação...
            </p>

          ) : concluido ? (
            <div className="text-center space-y-5">

              <CheckCircle2
                size={44}
                strokeWidth={1.3}
                className="mx-auto text-[#c5a46d]"
              />

              <h2 className="text-white font-serif text-2xl">
                Senha redefinida!
              </h2>

              <p className="text-gray-400 text-sm leading-relaxed">
                Sua senha foi alterada com sucesso.
                Você já pode acessar sua conta.
              </p>

              {erro && (
                <p role="alert" className="text-red-400 text-sm">
                  {erro}
                </p>
              )}

              <Link
                to="/login"
                className="block w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition"
              >
                Voltar ao login
              </Link>

            </div>

          ) : !sessaoValida ? (
            <div className="text-center space-y-5">

              <AlertCircle
                size={44}
                strokeWidth={1.3}
                className="mx-auto text-red-400"
              />

              <h2 className="text-white font-serif text-2xl">
                Link indisponível
              </h2>

              <p className="text-gray-400 text-sm leading-relaxed">
                {erro || 'Este link é inválido, expirou ou não corresponde à sessão atual. Solicite um novo link de recuperação.'}
              </p>

              <Link
                to={`/esqueci-senha?area=${area}`}
                className="block w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Solicitar novo link
              </Link>

            </div>

          ) : mfa === 'consultando' ? (
            <p className="text-gray-400 text-sm text-center">Consultando segurança da conta...</p>
          ) : mfa === 'erro' ? (
            <div className="space-y-4 text-center">
              <p role="alert" className="text-red-400 text-sm">Não foi possível confirmar a segurança da conta.</p>
              <button type="button" onClick={reiniciarMfa} className="text-[#c5a46d]">Tentar novamente</button>
              <Link className="block text-gray-400 text-sm" to={`/esqueci-senha?area=${area}`}>Solicitar novo link</Link>
            </div>
          ) : mfa === 'necessario' ? (
            <form className="space-y-5" onSubmit={event => { event.preventDefault(); void verificarCodigo(codigo) }}>
              <h2 className="text-white font-serif text-2xl">Confirme sua identidade</h2>
              <p className="text-gray-400 text-sm">Informe o código do seu aplicativo autenticador para continuar.</p>
              <CodigoVerificacao id="codigo-recuperacao" valor={codigo} estado={estadoCodigo} onChange={valor => {
                if (ocupado.current || estadoCodigo === 'sucesso') return
                setCodigo(valor)
                setEstadoCodigo('normal')
                setErroMfa('')
                if (/^\d{6}$/.test(valor)) void verificarCodigo(valor)
              }} />
              {erroMfa && <p role="alert" className="text-red-400 text-sm">{erroMfa}</p>}
              <button type="submit" disabled={codigo.length !== 6 || estadoCodigo === 'validando' || estadoCodigo === 'sucesso'} className="w-full bg-[#c5a46d] text-[#111111] py-3 font-semibold disabled:opacity-50">Verificar código</button>
              <a href="mailto:suporte@celevari.com.br" className="block text-center text-[#c5a46d] text-xs">Não tenho acesso ao autenticador</a>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">

              <div>
                <label
                  htmlFor="nova-senha"
                  className="block text-gray-300 text-sm mb-2"
                >
                  Nova senha
                </label>

                <PasswordInput
                  id="nova-senha"
                  required
                  minLength={TAMANHO_MINIMO_SENHA}
                  autoComplete="new-password"
                  disabled={salvando}
                  value={senha}
                  onChange={(event) =>
                    setSenha(event.target.value)
                  }
                  placeholder="Digite sua nova senha"
                />

                <RequisitosSenha senha={senha} />
              </div>

              <div>
                <label
                  htmlFor="confirmar-senha"
                  className="block text-gray-300 text-sm mb-2"
                >
                  Confirmar nova senha
                </label>

                <PasswordInput
                  id="confirmar-senha"
                  required
                  minLength={TAMANHO_MINIMO_SENHA}
                  autoComplete="new-password"
                  disabled={salvando}
                  value={confirmarSenha}
                  onChange={(event) =>
                    setConfirmarSenha(event.target.value)
                  }
                  placeholder="Repita sua nova senha"
                />

                {confirmarSenha && (
                  <p
                    className={`mt-3 text-xs ${
                      senha === confirmarSenha
                        ? 'text-[#c5a46d]'
                        : 'text-red-400'
                    }`}
                  >
                    {senha === confirmarSenha
                      ? 'As senhas coincidem.'
                      : 'As senhas não coincidem.'}
                  </p>
                )}
              </div>

              {erro && (
                <p role="alert" className="text-red-400 text-sm">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  salvando ||
                  !senhaValida(senha) ||
                  senha !== confirmarSenha
                }
                className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {salvando
                  ? 'Salvando...'
                  : 'Redefinir senha'}
              </button>

            </form>
          )}

        </div>

        <div className="flex items-center justify-center gap-2 mt-8 text-gray-500">
          <Lock size={13} />

          <span className="text-xs">
            Ambiente seguro
          </span>
        </div>

      </div>
    </main>
  )
}