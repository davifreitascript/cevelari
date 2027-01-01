import { mensagemErroAuth } from '../lib/errosAutenticacao'
import MonogramaCelevari from '../components/MonogramaCelevari'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function EsqueciSenha() {
  const [searchParams] = useSearchParams()

  const areaParam = searchParams.get('area')
  const area = areaParam === 'admin' || areaParam === 'moderador' ? areaParam : 'formando'

  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (enviando) return

    setErro('')
    setEnviando(true)

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/redefinir-senha?area=${area}`,
          }
        )

      if (error) throw error

      setEnviado(true)
    } catch (error) {
      setErro(mensagemErroAuth(error, 'recuperacao'))
    } finally {
      setEnviando(false)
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
            Recuperar senha
          </h1>

          <p className="text-gray-400 text-sm leading-relaxed">
            Informe seu e-mail para recuperar o acesso à sua conta.
          </p>
        </div>

        <div className="border border-[#c5a46d]/30 rounded-xl p-6 sm:p-8 bg-[#181818]">

          {enviado ? (
            <div className="text-center space-y-5">

              <CheckCircle2
                size={42}
                strokeWidth={1.3}
                className="mx-auto text-[#c5a46d]"
              />

              <h2 className="text-white font-serif text-2xl">
                Verifique seu e-mail
              </h2>

              <p className="text-gray-400 text-sm leading-relaxed">
                Se o e-mail informado estiver cadastrado,
                você receberá um link para redefinir sua senha.
              </p>

              <p className="text-gray-300 text-sm break-all">
                {email}
              </p>

              <p className="text-gray-500 text-xs leading-relaxed">
                Verifique também sua caixa de spam
                ou lixo eletrônico.
              </p>

              <Link
                to="/login"
                className="block w-full border border-[#c5a46d]/50 text-[#c5a46d] py-3 text-sm hover:bg-[#c5a46d]/10 transition"
              >
                Voltar ao login
              </Link>

            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-6"
            >

              <div>
                <label
                  htmlFor="email"
                  className="block text-gray-300 text-sm mb-2"
                >
                  E-mail
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    strokeWidth={1.5}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    disabled={enviando}
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    placeholder="Seu e-mail cadastrado"
                    className="w-full bg-[#222222] border border-gray-700 text-white pl-12 pr-4 py-3 outline-none focus:border-[#c5a46d] transition"
                  />
                </div>
              </div>

              {erro && (
                <p
                  role="alert"
                  className="text-red-400 text-sm"
                >
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="w-full bg-[#c5a46d] text-[#111111] py-3 uppercase tracking-widest text-sm font-semibold hover:bg-[#d7ba85] transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {enviando
                  ? 'Enviando...'
                  : 'Recuperar senha'}
              </button>

            </form>
          )}

        </div>

        <div className="text-center mt-8">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-gray-400 text-sm hover:text-[#c5a46d] transition"
          >
            <ArrowLeft size={16} />
            Voltar ao login
          </Link>
        </div>

      </div>
    </main>
  )
}