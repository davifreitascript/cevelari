import { otimizarEnvio } from '../lib/otimizarImagem'
import MonogramaCelevari from '../components/MonogramaCelevari'
import { useEffect, useState, type SyntheticEvent } from 'react'
import AceiteLegal from '../components/AceiteLegal'
import AjustarFotoPerfil from '../components/AjustarFotoPerfil'
import CamposChavePix from '../components/CamposChavePix'
import { CIDADE_OPERACAO_PIX, normalizarChavePix, validarChavePix, type TipoChavePix } from '../lib/chavePix'
import { VERSAO_LEGAL } from '../lib/legal'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { FunctionsHttpError } from '@supabase/supabase-js'

function CadastroFormando() {
  const { token } = useParams()

  const [aceiteLegal, setAceiteLegal] = useState(false)
  const [nome, setNome] = useState('')
  const [curso, setCurso] = useState('')
  const [email, setEmail] = useState('')
  const [pixTipo, setPixTipo] = useState<TipoChavePix>('aleatoria')
  const [pixChave, setPixChave] = useState('')
  const [pixNomeTitular, setPixNomeTitular] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [ajustandoFoto, setAjustandoFoto] = useState(false)
  const [aviso, setAviso] = useState('')
  const [validando, setValidando] = useState(true)
  const [linkValido, setLinkValido] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [conviteEnviado, setConviteEnviado] = useState(true)

  useEffect(() => {
    let ativo = true

    async function validarLink() {
      if (!token) {
        setLinkValido(false)
        setValidando(false)
        return
      }

      try {
        const { data, error } = await supabase.functions.invoke(
          'validar-link-cadastro',
          {
            body: { token },
          },
        )

        if (error) throw error

        if (ativo) {
          setLinkValido(data?.valido === true)

          if (data?.valido !== true) {
            setAviso('Este link é inválido, expirou ou já foi utilizado.')
          }
        }
      } catch (error) {
        console.error('Erro ao validar link:', error)

        if (ativo) {
          setLinkValido(false)
          setAviso('Não foi possível validar seu link. Tente novamente.')
        }
      } finally {
        if (ativo) setValidando(false)
      }
    }

    validarLink()

    return () => {
      ativo = false
    }
  }, [token])

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    if (enviando) return
    if (!aceiteLegal) { setAviso('Leia e aceite os documentos vigentes.'); return }

    if (!token || !linkValido) {
      setAviso('Link de cadastro inválido.')
      return
    }

    if (!email.trim()) {
      setAviso('Informe seu endereço de e-mail.')
      return
    }

    if (ajustandoFoto) {
      setAviso('Aplique ou cancele o ajuste da fotografia antes de enviar.')
      return
    }

    if (!foto) {
      setAviso('Envie uma fotografia para continuar.')
      return
    }

    const chaveNormalizada = normalizarChavePix(pixTipo, pixChave)
    if (!validarChavePix(pixTipo, chaveNormalizada) || !pixNomeTitular.trim()) {
      setAviso('Confira o formato da chave Pix e o nome do recebedor.')
      return
    }

    setEnviando(true)
    setAviso('')

    try {
      const formData = new FormData()

      formData.append('token', token)
      formData.append('termos_versao', VERSAO_LEGAL)
      formData.append('privacidade_versao', VERSAO_LEGAL)
      formData.append('aceite_legal', String(aceiteLegal))
      formData.append('nome', nome.trim())
      formData.append('curso', curso.trim())
      formData.append('email', email.trim().toLowerCase())
      formData.append('mensagem', mensagem.trim())
      formData.append('foto', await otimizarEnvio(foto, 1024))
      formData.append('pix_tipo', pixTipo)
      formData.append('pix_chave', chaveNormalizada)
      formData.append('pix_nome_titular', pixNomeTitular.trim())
      formData.append('pix_cidade_titular', CIDADE_OPERACAO_PIX)

      const { data, error } = await supabase.functions.invoke(
        'finalizar-cadastro-formando-pix',
        {
          body: formData,
        },
      )

      if (error) throw error

      if (!data?.sucesso) {
        throw new Error(data?.erro || 'Não foi possível concluir o cadastro.')
      }

      setConviteEnviado(data.convite_enviado !== false)
      setConcluido(true)
      setLinkValido(false)
    } catch (error) {
      let mensagemErro =
        'Não foi possível concluir seu cadastro. Tente novamente.'

      if (error instanceof FunctionsHttpError) {
        try {
          const resposta = await error.context.json()

          if (typeof resposta?.erro === 'string') {
            mensagemErro = resposta.erro
          }
        } catch {
          // Mantém a mensagem padrão.
        }
      }

      setAviso(mensagemErro)
    } finally {
      setEnviando(false)
    }
  }

  if (validando) {
    return (
      <main className="min-h-screen bg-[#f5f1e9] flex items-center justify-center px-6">
        <p className="text-sm text-[#686157]">Validando seu link...</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#f5f1e9] px-6 py-16 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <div className="mb-12 text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-[#a1844f]">
            Faça parte dessa história
          </p>

          <h1 className="mt-5 font-serif text-4xl text-[#201d19] sm:text-5xl">
            Seu momento, sua história.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#686157]">
            Preencha seus dados e compartilhe um pouco da sua trajetória
            para fazer parte da nossa celebração.
          </p>
        </div>

        {concluido ? (
          <div className="border border-[#e2dbcf] bg-white p-10 text-center shadow-sm">
            <h2 className="font-serif text-3xl text-[#201d19]">
              Cadastro recebido!
            </h2>

            {conviteEnviado ? <>
              <p className="mt-5 text-sm leading-7 text-[#686157]">
                Seus dados foram enviados com sucesso. Confira o convite enviado ao seu e-mail para definir sua senha.
              </p>
              <p className="mt-4 text-sm leading-7 text-[#686157]">
                Caso não encontre o convite, verifique também sua caixa de spam.
              </p>
            </> : <p role="alert" className="mt-5 text-sm leading-7 text-[#686157]">
              Seu cadastro foi recebido, mas não foi possível confirmar o envio do convite.
              Entre em contato com o suporte para receber acesso. Não refaça o cadastro.
            </p>}
          </div>
        ) : !linkValido ? (
          <div className="border border-[#e2dbcf] bg-white p-10 text-center shadow-sm">
            <h2 className="font-serif text-2xl text-[#201d19]">
              Link indisponível
            </h2>

            <p className="mt-4 text-sm leading-7 text-[#686157]">
              {aviso || 'Este link não pode ser utilizado.'}
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="border border-[#e2dbcf] bg-white p-6 shadow-sm sm:p-10"
          >
            <div className="mb-9 border-b border-[#e9e3d9] pb-6">
              <h2 className="font-serif text-2xl text-[#201d19]">
                Dados pessoais
              </h2>

              <p className="mt-2 text-xs text-[#8b8377]">
                Preencha as informações solicitadas.
              </p>
            </div>

            <div className="space-y-7">
              <div>
                <label
                  htmlFor="nome"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Nome completo
                </label>

                <input
                  id="nome"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  placeholder="Digite seu nome completo"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />
              </div>

              <div>
                <label
                  htmlFor="curso"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Curso
                </label>

                <input
                  id="curso"
                  type="text"
                  required
                  minLength={2}
                  maxLength={150}
                  value={curso}
                  onChange={(event) => setCurso(event.target.value)}
                  placeholder="Digite o nome do seu curso"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  E-mail de acesso
                </label>

                <input
                  id="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Digite seu melhor endereço de e-mail"
                  className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />

                <p className="mt-2 text-xs leading-6 text-[#8b8377]">
                  Você receberá neste endereço o convite para criar sua senha
                  e acessar sua conta.
                </p>
              </div>

              <div>
                <label
                  htmlFor="mensagem"
                  className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                >
                  Sua mensagem
                </label>

                <textarea
                  id="mensagem"
                  rows={5}
                  maxLength={500}
                  value={mensagem}
                  onChange={(event) => setMensagem(event.target.value)}
                  placeholder="Compartilhe uma mensagem sobre sua trajetória..."
                  className="w-full resize-y border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                />

                <p className="mt-2 text-right text-xs text-[#a49c90]">
                  {mensagem.length}/500 caracteres
                </p>
              </div>

              <AjustarFotoPerfil onFoto={setFoto} onEditando={setAjustandoFoto} disabled={enviando} />

              <div className="border-t border-[#e9e3d9] pt-9">
                <div className="mb-7">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#a1844f]">
                    Seus recebimentos
                  </p>

                  <h2 className="mt-3 font-serif text-2xl text-[#201d19]">
                    Dados de recebimento Pix
                  </h2>

                  <p className="mt-3 text-sm leading-7 text-[#686157]">
                    Informe uma chave Pix de sua titularidade para receber
                    diretamente as contribuições dos seus convidados.
                  </p>
                </div>

                <div className="space-y-6">
                  <CamposChavePix claro tipo={pixTipo} chave={pixChave} disabled={enviando}
                    onTipo={tipo => { setPixTipo(tipo); setPixChave('') }} onChave={setPixChave} />

                  <div>
                    <label
                      htmlFor="pixNomeTitular"
                      className="mb-2 block text-xs uppercase tracking-[0.15em] text-[#686157]"
                    >
                      Nome do recebedor *
                    </label>

                    <input
                      id="pixNomeTitular"
                      type="text"
                      required
                      maxLength={25}
                      value={pixNomeTitular}
                      onChange={(event) =>
                        setPixNomeTitular(event.target.value.slice(0, 25))
                      }
                      placeholder="Nome do titular, abreviado se necessário"
                      className="w-full border border-[#d8d0c2] bg-[#fdfcf9] px-5 py-4 text-sm outline-none transition focus:border-[#a1844f]"
                    />

                    <p className="mt-2 text-right text-xs text-[#a49c90]">
                      {pixNomeTitular.length}/25 caracteres
                    </p>
                  </div>

                  <div className="border border-[#e2dbcf] bg-[#f5f1e9] p-5">
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#a1844f]">
                      Informações importantes
                    </p>

                    <p className="mt-3 text-xs leading-6 text-[#686157]">
                      Os valores serão enviados diretamente à conta
                      vinculada à chave Pix informada. Confira os dados
                      cuidadosamente. Sua chave será compartilhada com
                      os convidados durante o processo de pagamento.
                    </p>
                  </div>
                </div>
              </div>


              <AceiteLegal checked={aceiteLegal} onChange={setAceiteLegal} disabled={enviando} />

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
                disabled={enviando || ajustandoFoto || !aceiteLegal}
                className="w-full bg-[#201e1a] px-8 py-5 text-xs uppercase tracking-[0.18em] text-white transition hover:bg-[#a1844f] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {enviando ? 'Enviando cadastro...' : 'Enviar meu cadastro'}
              </button>

              <p className="text-center text-xs leading-6 text-[#a49c90]">
                Confira suas informações antes de enviar.
              </p>
            </div>
          </form>
        )}

        <p className="mt-8 text-center font-serif text-lg tracking-[0.12em] text-[#a1844f]">
          <span className="cv-marca"><MonogramaCelevari /><span>CELEVARI</span></span>
        </p>
      </div>
    </main>
  )
}

export default CadastroFormando