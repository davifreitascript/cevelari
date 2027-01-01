import { useToast } from '../context/ToastContext'

import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  Send,
  CheckCircle2,
  ShieldCheck,
  MessageCircle,
  AlertCircle,
  Copy,
} from 'lucide-react'

import {
  Turnstile,
  type TurnstileInstance,
} from '@marsidev/react-turnstile'

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import PaginaInstitucional from '../components/PaginaInstitucional'

const assuntos = [
  { valor: 'duvidas_gerais', titulo: 'Dúvidas gerais' },
  { valor: 'cadastro_acesso', titulo: 'Cadastro e acesso à conta' },
  { valor: 'presentes_contribuicoes', titulo: 'Presentes e contribuições' },
  { valor: 'pagamentos_reembolsos', titulo: 'Pagamentos e reembolsos' },
  { valor: 'privacidade', titulo: 'Privacidade e proteção de dados' },
  { valor: 'sugestoes', titulo: 'Sugestões e feedback' },
  { valor: 'outros', titulo: 'Outros assuntos' },
]

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

const campoClasse =
  'w-full border cv-inst-border cv-inst-field px-4 py-3 text-sm cv-inst-ink outline-none transition cv-inst-field-focus disabled:opacity-60'

export default function Contato() {
  const notificar = useToast()
  const turnstileRef = useRef<TurnstileInstance>(null)
  const envioEmAndamento = useRef(false)

  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [assunto, setAssunto] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [ciencia, setCiencia] = useState(false)
  const [token, setToken] = useState('')

  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [protocolo, setProtocolo] = useState('')
  const [copiado, setCopiado] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (envioEmAndamento.current) return

    setErro('')

    if (
      nome.trim().length < 2 ||
      !email.trim() ||
      !assunto ||
      mensagem.trim().length < 10
    ) {
      setErro('Preencha corretamente todos os campos.')
      return
    }

    if (!ciencia) {
      setErro('Confirme a ciência da Política de Privacidade.')
      return
    }

    if (!token) {
      setErro('Conclua a verificação de segurança.')
      return
    }

    envioEmAndamento.current = true
    setEnviando(true)

    try {
      const { data, error } = await supabase.functions.invoke(
        'enviar-atendimento',
        {
          body: {
            nome: nome.trim(),
            email: email.trim(),
            assunto,
            mensagem: mensagem.trim(),
            ciencia_privacidade: ciencia,
            turnstile_token: token,
          },
        }
      )

      if (error) {
        if (error instanceof FunctionsHttpError) {
          const resposta = await error.context.json().catch(() => null)

          if (typeof resposta?.mensagem === 'string') {
            setErro(resposta.mensagem)
            return
          }
        }

        throw error
      }

      if (
        data?.sucesso !== true ||
        typeof data?.protocolo !== 'string' ||
        !data.protocolo
      ) {
        throw new Error('Resposta inválida.')
      }

      setProtocolo(data.protocolo)

      setNome('')
      setEmail('')
      setAssunto('')
      setMensagem('')
      setCiencia(false)

    } catch {
      setErro(
        'Não foi possível confirmar o envio. Antes de tentar novamente, entre em contato por e-mail para evitar solicitações duplicadas.'
      )
    } finally {
      setToken('')
      turnstileRef.current?.reset()
      envioEmAndamento.current = false
      setEnviando(false)
    }
  }

  async function copiarProtocolo() {
    try {
      await navigator.clipboard.writeText(protocolo)
      setCopiado(true)
      notificar('sucesso', 'Protocolo copiado.')
    } catch {
      setCopiado(false)
      notificar('erro', 'Não foi possível copiar o protocolo.')
    }
  }

  return (
    <PaginaInstitucional
      categoria="Atendimento Celevari"
      titulo="Como podemos ajudar?"
      descricao="Estamos aqui para esclarecer suas dúvidas e ouvir você."
    >

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_280px]">

        {/* Formulário */}
        <section className="border cv-inst-border cv-inst-card p-6 sm:p-8">

          {protocolo ? (

            <div className="space-y-6 py-8 text-center">

              <CheckCircle2
                size={48}
                strokeWidth={1.3}
                className="mx-auto cv-inst-accent"
              />

              <h2 className="font-serif text-3xl cv-inst-ink">
                Mensagem recebida!
              </h2>

              <p className="text-sm leading-relaxed cv-inst-muted">
                Sua solicitação foi registrada.
                Nossa equipe poderá entrar em contato
                pelo e-mail informado.
              </p>

              <div className="border cv-inst-border cv-inst-field p-5">

                <p className="mb-3 text-xs uppercase tracking-widest cv-inst-muted">
                  Protocolo de atendimento
                </p>

                <p className="break-all font-mono text-sm cv-inst-ink">
                  {protocolo}
                </p>

                <button
                  type="button"
                  onClick={copiarProtocolo}
                  className="mx-auto mt-4 flex items-center gap-2 text-xs cv-inst-accent cv-inst-hover-ink"
                >
                  <Copy size={14} />
                  {copiado ? 'Protocolo copiado' : 'Copiar protocolo'}
                </button>

              </div>

              <p className="text-xs leading-relaxed cv-inst-muted">
                Guarde este protocolo para futuras consultas
                com nossa equipe de atendimento.
              </p>

              <Link
                to="/"
                className="block cv-inst-button px-6 py-3 text-xs font-semibold uppercase tracking-widest transition"
              >
                Voltar ao início
              </Link>

            </div>

          ) : (

            <>

              <h2 className="font-serif text-2xl cv-inst-ink">
                Envie sua mensagem
              </h2>

              <p className="mb-8 mt-3 text-sm leading-relaxed cv-inst-muted">
                Preencha os campos abaixo para entrar em contato
                com nossa equipe.
              </p>

              <form onSubmit={handleSubmit} className="space-y-6">

                <div>
                  <label
                    htmlFor="contato-nome"
                    className="mb-2 block text-sm cv-inst-muted"
                  >
                    Nome completo
                  </label>

                  <input
                    id="contato-nome"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={120}
                    disabled={enviando}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Seu nome"
                    className={campoClasse}
                  />
                </div>

                <div>
                  <label
                    htmlFor="contato-email"
                    className="mb-2 block text-sm cv-inst-muted"
                  >
                    E-mail
                  </label>

                  <input
                    id="contato-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    disabled={enviando}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Seu melhor e-mail"
                    className={campoClasse}
                  />
                </div>

                <div>
                  <label
                    htmlFor="contato-assunto"
                    className="mb-2 block text-sm cv-inst-muted"
                  >
                    Assunto
                  </label>

                  <select
                    id="contato-assunto"
                    required
                    disabled={enviando}
                    value={assunto}
                    onChange={(e) => setAssunto(e.target.value)}
                    className={campoClasse}
                  >
                    <option value="">Selecione um assunto</option>

                    {assuntos.map((item) => (
                      <option key={item.valor} value={item.valor}>
                        {item.titulo}
                      </option>
                    ))}

                  </select>
                </div>

                <div>
                  <label
                    htmlFor="contato-mensagem"
                    className="mb-2 block text-sm cv-inst-muted"
                  >
                    Mensagem
                  </label>

                  <textarea
                    id="contato-mensagem"
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={6}
                    disabled={enviando}
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder="Como podemos ajudar você?"
                    className={`${campoClasse} resize-y`}
                  />

                  <p className="mt-2 text-right text-xs cv-inst-muted">
                    {mensagem.length}/3000 caracteres
                  </p>

                </div>

                <div className="flex items-start gap-3">

                  <input
                    id="contato-privacidade"
                    type="checkbox"
                    required
                    disabled={enviando}
                    checked={ciencia}
                    onChange={(e) => setCiencia(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 cv-inst-check"
                  />

                  <label
                    htmlFor="contato-privacidade"
                    className="text-xs leading-relaxed cv-inst-muted"
                  >
                    Li a{' '}
                    <Link
                      to="/politica-de-privacidade"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cv-inst-accent underline"
                    >
                      Política de Privacidade
                    </Link>
                    {' '}e estou ciente do tratamento dos meus
                    dados para fins de atendimento.
                  </label>

                </div>

                {/* Verificação de segurança */}
                {siteKey ? (

                  <Turnstile
                    ref={turnstileRef}
                    siteKey={siteKey}
                    onSuccess={(novoToken) => {
                      setToken(novoToken)
                    }}
                    onExpire={() => {
                      setToken('')
                    }}
                    onError={() => {
                      setToken('')
                      setErro(
                        'Não foi possível realizar a verificação de segurança.'
                      )
                    }}
                    options={{
                      action: 'contato',
                      theme: 'light',
                      size: 'flexible',
                    }}
                  />

                ) : (

                  <p className="text-sm cv-inst-error-text">
                    Formulário temporariamente indisponível.
                    Utilize nosso e-mail de atendimento.
                  </p>

                )}

                {erro && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 border cv-inst-error p-4 text-sm cv-inst-error-text"
                  >
                    <AlertCircle size={18} className="shrink-0" />
                    <p>{erro}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    enviando ||
                    !token ||
                    !ciencia ||
                    !siteKey
                  }
                  className="flex w-full items-center justify-center gap-3 cv-inst-button px-6 py-4 text-xs font-semibold uppercase tracking-widest transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={16} />

                  {enviando
                    ? 'Enviando mensagem...'
                    : 'Enviar mensagem'}
                </button>

              </form>

            </>

          )}

        </section>

        {/* Informações de atendimento */}
        <aside className="space-y-5">

          <div className="border cv-inst-border cv-inst-card p-6">

            <Mail
              size={28}
              strokeWidth={1.4}
              className="mb-4 cv-inst-accent"
            />

            <h3 className="font-serif text-xl cv-inst-ink">
              Atendimento por e-mail
            </h3>

            <p className="mt-3 text-sm leading-relaxed cv-inst-muted">
              Você também pode entrar em contato diretamente
              pelo nosso e-mail institucional.
            </p>

            <a
              href="mailto:suporte@celevari.com.br"
              className="mt-4 block break-all text-sm cv-inst-accent transition cv-inst-hover-ink"
            >
              suporte@celevari.com.br
            </a>

          </div>

          <div className="border cv-inst-border cv-inst-card p-6">

            <MessageCircle
              size={28}
              strokeWidth={1.4}
              className="mb-4 cv-inst-accent"
            />

            <h3 className="font-serif text-xl cv-inst-ink">
              Dúvidas sobre a plataforma?
            </h3>

            <p className="mt-3 text-sm leading-relaxed cv-inst-muted">
              Conheça o funcionamento da Celevari e descubra
              como participar das celebrações.
            </p>

            <Link
              to="/como-funciona"
              className="mt-4 inline-block text-sm cv-inst-accent cv-inst-hover-ink"
            >
              Saiba como funciona
            </Link>

          </div>

          <div className="rounded-xl cv-inst-card border cv-inst-border p-6">

            <ShieldCheck
              size={28}
              strokeWidth={1.4}
              className="mb-4 cv-inst-accent"
            />

            <h3 className="font-serif text-xl cv-inst-ink">
              Sua segurança importa
            </h3>

            <p className="mt-3 text-sm leading-relaxed cv-inst-muted">
              Nunca informe senhas, códigos de autenticação
              ou dados bancários em suas mensagens.
            </p>

          </div>

        </aside>

      </div>

    </PaginaInstitucional>
  )
}