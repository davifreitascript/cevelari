import MonogramaCelevari from '../components/MonogramaCelevari'
import RequisitosSenha from '../components/RequisitosSenha'
import { senhaValida } from '../lib/validarSenha'
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'

function DefinirSenha() {
  const [verificando, setVerificando] = useState(true)
  const [sessaoValida, setSessaoValida] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [aviso, setAviso] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  useEffect(() => {
    async function verificarSessao() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        setAviso('Não foi possível validar seu convite.')
        setSessaoValida(false)
      } else {
        setSessaoValida(!!data.session)
      }

      setVerificando(false)
    }

    verificarSessao()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (salvando || !sessaoValida) return
    setAviso('')

    if (!senhaValida(senha)) {
      setAviso('Sua senha deve atender a todos os requisitos obrigatórios.')
      return
    }

    if (senha !== confirmarSenha) {
      setAviso('As senhas não coincidem.')
      return
    }

    setSalvando(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password: senha,
      })

      if (error) throw error

      setSenha('')
      setConfirmarSenha('')
      setConcluido(true)
    } catch (error) {
      console.error('Erro ao definir senha:', error)

      setAviso(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar sua senha.',
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f1e9] px-6 py-16">
      <div className="w-full max-w-md border border-[#e2dbcf] bg-white p-8 shadow-sm sm:p-10">
        <div className={concluido || verificando || !sessaoValida ? 'text-center' : 'mb-8 text-center'}>
          <p className="text-xs uppercase tracking-[0.3em] text-[#a1844f]">
            Acesso à plataforma
          </p>

          <h1 className="mt-5 font-serif text-3xl text-[#201d19]">
            {concluido ? 'Senha cadastrada!' : verificando ? 'Validando convite' : !sessaoValida ? 'Convite indisponível' : 'Defina sua senha'}
          </h1>

          {!concluido && !verificando && sessaoValida && (
            <p className="mt-4 text-sm leading-7 text-[#686157]">
              Crie uma senha para acessar a Celevari com segurança.
            </p>
          )}
        </div>

        {verificando ? (
          <p role="status" className="mt-4 text-center text-sm text-[#686157]">
            Aguarde enquanto verificamos o acesso.
          </p>
        ) : concluido ? (
          <div className="text-center">
            <p role="status" className="mt-4 text-sm leading-7 text-[#686157]">
              Entre na sua conta para continuar. A aprovação é necessária somente para acessar o painel de formando.
            </p>
            <Link to="/login" className="mt-6 inline-block rounded-lg bg-[#201d19] px-6 py-3 text-sm text-white">Continuar para o login</Link>
            <Link to="/cadastro-formando" className="mt-4 block text-sm underline">Solicitar acesso como formando</Link>
          </div>
        ) : !sessaoValida ? (
          <div className="text-center">
            <p className="mt-4 text-sm leading-7 text-[#686157]">
              Este convite é inválido, expirou ou já foi utilizado. Solicite
              um novo convite à administração.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="senha"
                className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
              >
                Nova senha
              </label>

              <input
                id="senha"
                disabled={salvando}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                placeholder="Crie uma senha"
                className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
              />
              <RequisitosSenha senha={senha} />
            </div>

            <div>
              <label
                htmlFor="confirmarSenha"
                className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
              >
                Confirmar senha
              </label>

              <input
                id="confirmarSenha"
                disabled={salvando}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmarSenha}
                onChange={(event) => setConfirmarSenha(event.target.value)}
                placeholder="Digite a senha novamente"
                className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
              />
              {confirmarSenha && (
                <p className={`mt-3 text-xs ${senha === confirmarSenha ? 'text-green-700' : 'text-red-600'}`}>
                  {senha === confirmarSenha ? 'As senhas coincidem.' : 'As senhas não coincidem.'}
                </p>
              )}
            </div>

            {aviso && (
              <div
                role="alert"
                className="border border-[#c6a66a]/50 bg-[#f5f1e9] p-4 text-sm leading-6 text-[#686157]"
              >
                {aviso}
              </div>
            )}

            <button
              type="submit"
              disabled={salvando || !senhaValida(senha) || senha !== confirmarSenha}
              className="w-full bg-[#201e1a] px-8 py-5 text-xs uppercase tracking-[0.18em] text-white transition hover:bg-[#a1844f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {salvando ? 'Salvando senha...' : 'Cadastrar minha senha'}
            </button>
          </form>
        )}

        <p className="mt-8 text-center font-serif text-lg tracking-[0.12em] text-[#a1844f]">
          <span className="cv-marca"><MonogramaCelevari /><span>CELEVARI</span></span>
        </p>
      </div>
    </main>
  )
}

export default DefinirSenha