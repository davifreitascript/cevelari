
import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Lock } from 'lucide-react'
import PasswordInput from '../components/PasswordInput'

import {
  supabase,
  obterSessaoRecuperacao,
  identificarSessao,
  atualizarSenhaRecuperacao,
} from '../lib/supabase'

export default function RedefinirSenha() {
  const [searchParams] = useSearchParams()

  const area =
    searchParams.get('area') === 'admin'
      ? 'admin'
      : 'formando'

  const [verificando, setVerificando] = useState(true)
  const [sessaoValida, setSessaoValida] = useState(false)
  const [sessaoId, setSessaoId] = useState<string | null>(null)

  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  useEffect(() => {
    let active = true
    let recuperacaoConfirmada = false

    function validarRecuperacao(session: Session | null) {
      if (!active) return

      const recuperacaoId = obterSessaoRecuperacao()

      if (
        session &&
        recuperacaoId &&
        identificarSessao(session) === recuperacaoId
      ) {
        recuperacaoConfirmada = true
        setSessaoId(recuperacaoId)
        setSessaoValida(true)
        setVerificando(false)
      } else {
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
  }, [])

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (salvando || !sessaoValida) return

    setErro('')

    if (senha.length < 8) {
      setErro('Sua senha deve ter pelo menos 8 caracteres.')
      return
    }

    if (senha !== confirmarSenha) {
      setErro('As senhas não coincidem.')
      return
    }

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
    } catch {
      setErro(
        'Não foi possível redefinir sua senha. Tente novamente.'
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#111111] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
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

        <div className="border border-[#c5a46d]/30 rounded-sm p-6 sm:p-8 bg-[#181818]">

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
                to={`/${area}/login`}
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
                Este link é inválido, expirou ou não corresponde
                à sessão atual. Solicite um novo link de recuperação.
              </p>

              <Link
                to={`/esqueci-senha?area=${area}`}
                className="block w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Solicitar novo link
              </Link>

            </div>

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
                  minLength={8}
                  autoComplete="new-password"
                  disabled={salvando}
                  value={senha}
                  onChange={(event) =>
                    setSenha(event.target.value)
                  }
                  placeholder="Digite sua nova senha"
                />

                <div className="flex items-center gap-2 mt-3">
                  <CheckCircle2
                    size={14}
                    className={
                      senha.length >= 8
                        ? 'text-[#c5a46d]'
                        : 'text-gray-600'
                    }
                  />

                  <p
                    className={`text-xs ${
                      senha.length >= 8
                        ? 'text-[#c5a46d]'
                        : 'text-gray-500'
                    }`}
                  >
                    Mínimo de 8 caracteres
                  </p>
                </div>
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
                  minLength={8}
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
                  senha.length < 8 ||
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