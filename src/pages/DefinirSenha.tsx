import MonogramaCelevari from '../components/MonogramaCelevari'
import RequisitosSenha from '../components/RequisitosSenha'
import { senhaValida, TAMANHO_MINIMO_SENHA } from '../lib/validarSenha'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { atualizarSenhaConvite, identificarSessao, supabase, verificarSessaoConvite } from '../lib/supabase'
import { mensagemErroAuth, sessaoAuthIndisponivel } from '../lib/errosAutenticacao'
import { Link } from 'react-router-dom'

function DefinirSenha() {
  const [verificando, setVerificando] = useState(true)
  const [sessaoId, setSessaoId] = useState<string | null>(null)
  const sessaoValida = !!sessaoId
  const ocupado = useRef(false)
  const [senha, setSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [aviso, setAviso] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [concluido, setConcluido] = useState(false)

  useEffect(() => {
    let ativo = true
    let revisao = 0
    async function verificar() {
      const tentativa = ++revisao
      try {
        const session = await verificarSessaoConvite()
        if (ativo && tentativa === revisao) setSessaoId(identificarSessao(session))
      } catch {
        if (ativo && tentativa === revisao) setSessaoId(null)
      } finally {
        if (ativo && tentativa === revisao) setVerificando(false)
      }
    }
    void verificar()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === 'SIGNED_OUT' || !session) {
        revisao++
        setSessaoId(null)
        setVerificando(false)
      } else if (evento === 'SIGNED_IN' || evento === 'TOKEN_REFRESHED') {
        // Não execute chamadas Auth dentro do callback do SDK.
        window.setTimeout(() => { if (ativo) void verificar() }, 0)
      }
    })
    return () => { ativo = false; subscription.unsubscribe() }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (ocupado.current || !sessaoId) return
    setAviso('')

    if (!senhaValida(senha)) {
      setAviso('Sua senha deve atender a todos os requisitos obrigatórios.')
      return
    }

    if (senha !== confirmarSenha) {
      setAviso('As senhas não coincidem.')
      return
    }

    ocupado.current = true
    setSalvando(true)

    try {
      await atualizarSenhaConvite(sessaoId, senha)

      setSenha('')
      setConfirmarSenha('')
      setConcluido(true)
    } catch (error) {
      if (sessaoAuthIndisponivel(error)) setSessaoId(null)
      setAviso(mensagemErroAuth(error, 'senha'))
    } finally {
      ocupado.current = false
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
              Continue para acessar sua conta. A aprovação é necessária somente para acessar o painel de formando.
            </p>
            <Link to="/login" className="mt-6 inline-block rounded-lg bg-[#201d19] px-6 py-3 text-sm text-white">Continuar para o login</Link>
            <Link to="/cadastro-formando" className="mt-4 block text-sm underline">Solicitar acesso como formando</Link>
          </div>
        ) : !sessaoValida ? (
          <div className="text-center">
            <p className="mt-4 text-sm leading-7 text-[#686157]">
              {aviso || 'O link expirou, já foi utilizado ou a sessão não corresponde ao convite. Solicite um novo link de acesso.'}
            </p>
            <Link to="/esqueci-senha" className="mt-5 block text-sm underline">Solicitar link de recuperação</Link>
            <Link to="/criar-conta" className="mt-3 block text-sm underline">Voltar ao cadastro</Link>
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
                minLength={TAMANHO_MINIMO_SENHA}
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
                minLength={TAMANHO_MINIMO_SENHA}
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