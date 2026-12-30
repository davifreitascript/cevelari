import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import Skeleton from '../components/Skeleton'
import EmptyState from '../components/EmptyState'
import { Gift, GraduationCap, QrCode } from 'lucide-react'
import ConfirmarContribuicao from '../components/ConfirmarContribuicao'
import CheckoutMercadoPagoTeste from '../components/CheckoutMercadoPagoTeste'
import { marketplaceDisponivel } from '../lib/mercadoPagoMarketplace'
import { marketplaceHomologacao } from '../components/ConexaoMercadoPago'
import ProgressoArrecadacao from '../components/ProgressoArrecadacao'
import PagamentoPix from '../components/PagamentoPix'
import EnviarComprovantePix from '../components/EnviarComprovantePix'
import ModalPix from '../components/ModalPix'
import '../components/ModalPix.css'
import { codigoRecuperacaoPix, interpretarRecuperacaoPix } from '../lib/recuperarPix'
import type { ContribuicaoPix } from '../types/pagamento'

interface Formando {
  id: string
  nome: string
  curso: string
}

interface Arrecadacao {
  valor_meta: number
  valor_arrecadado: number
  valor_disponivel: number
  percentual_arrecadado: number
  pix_disponivel: boolean
  marketplace?: boolean
  ambiente: 'teste' | 'producao' | 'desativado'
}

interface Presente {
  id: string
  titulo: string
  descricao: string | null
  imagem_url: string | null
  arrecadacao: Arrecadacao | null
}

function lerCentavos(texto: string): number | null {
  const partes = /^(\d*)[,.]?(\d{0,2})$/.exec(texto.trim())
  if (!partes) return null

  const reais = Number(partes[1])
  const centavos = Number(partes[2].padEnd(2, '0'))
  const total = reais * 100 + centavos

  return Number.isSafeInteger(total) && total > 0 ? total : null
}

interface ListaDePresentesProps {
  formando: Formando
  aoEscolherOutro: () => void
  aoGerarPix: (titulo: string, pix: ContribuicaoPix) => void
  contribuicaoBloqueada: boolean
  setContribuicaoBloqueada: (bloqueado: boolean) => void
}

function ListaDePresentes({
  formando,
  aoEscolherOutro,
  aoGerarPix,
  contribuicaoBloqueada,
  setContribuicaoBloqueada,
}: ListaDePresentesProps) {
  const [presentes, setPresentes] = useState<Presente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [presenteSelecionadoId, setPresenteSelecionadoId] = useState<string | null>(null)
  const [valor, setValor] = useState('')
  const [valorConfirmado, setValorConfirmado] = useState<number | null>(null)
  const [usarMarketplace,setUsarMarketplace]=useState(false)
  const Confirmacao=usarMarketplace?CheckoutMercadoPagoTeste:ConfirmarContribuicao
  const [erroValor, setErroValor] = useState('')

  useEffect(() => {
    let atual = true

    async function carregar() {
      setCarregando(true)
      setErro(false)

      try {
        const { data, error } = await supabase
          .from('presentes')
          .select('id, titulo, descricao, imagem_url')
          .eq('formando_id', formando.id)
          .eq('ativo', true)
          .order('created_at', { ascending: false })

        if (error) throw error

        const presentesComArrecadacao = await Promise.all(
          (data ?? []).map(async presente => {
            const { data: arrecadacao, error: erroArrecadacao } =
              await supabase
                .rpc('consultar_arrecadacao_pix_direto', {
                  p_presente_id: presente.id,
                })
                .maybeSingle()

            if (erroArrecadacao) throw erroArrecadacao

            const dadosArrecadacao = arrecadacao as unknown as {
              valor_meta: number | string
              valor_arrecadado: number | string
              valor_disponivel: number | string
              percentual_arrecadado: number | string
              pix_disponivel: boolean
              ambiente: Arrecadacao['ambiente']
            } | null

            const marketplace = await marketplaceDisponivel(presente.id)
            return {
              ...presente,
              arrecadacao: dadosArrecadacao
                ? {
                  valor_meta: Number(dadosArrecadacao.valor_meta),
                  valor_arrecadado: Number(dadosArrecadacao.valor_arrecadado),
                  valor_disponivel: Number(dadosArrecadacao.valor_disponivel),
                  percentual_arrecadado: Number(dadosArrecadacao.percentual_arrecadado),
                  pix_disponivel: marketplace || dadosArrecadacao.pix_disponivel === true,
                  marketplace,
                  ambiente: marketplace ? 'teste' as const : dadosArrecadacao.ambiente,
                }
                : null,
            }
          }),
        )

        if (atual) setPresentes(presentesComArrecadacao)
      } catch {
        if (atual) setErro(true)
      } finally {
        if (atual) setCarregando(false)
      }
    }

    void carregar()
    return () => { atual = false }
  }, [formando.id, tentativa])

  useEffect(() => {
    let ativo = true
    let atualizando = false

    async function atualizarArrecadacao() {
      if (atualizando || document.hidden) return

      atualizando = true

      try {
        const atualizacoes = await Promise.all(
          presentes.map(async presente => {
            const { data, error } = await supabase
              .rpc('consultar_arrecadacao_pix_direto', {
                p_presente_id: presente.id,
              })
              .maybeSingle()

            if (error) throw error

            const dadosArrecadacao = data as unknown as {
              valor_meta: number | string
              valor_arrecadado: number | string
              valor_disponivel: number | string
              percentual_arrecadado: number | string
              pix_disponivel: boolean
              ambiente: Arrecadacao['ambiente']
            } | null

            const marketplace = await marketplaceDisponivel(presente.id)
            return {
              id: presente.id,
              arrecadacao: dadosArrecadacao
                ? {
                  valor_meta: Number(dadosArrecadacao.valor_meta),
                  valor_arrecadado: Number(dadosArrecadacao.valor_arrecadado),
                  valor_disponivel: Number(dadosArrecadacao.valor_disponivel),
                  percentual_arrecadado: Number(dadosArrecadacao.percentual_arrecadado),
                  pix_disponivel: marketplace || dadosArrecadacao.pix_disponivel === true,
                  marketplace,
                  ambiente: marketplace ? 'teste' as const : dadosArrecadacao.ambiente,
                }
                : null,
            }
          }),
        )

        if (!ativo) return

        setPresentes(anteriores =>
          anteriores.map(presente => {
            const atualizado = atualizacoes.find(
              item => item.id === presente.id,
            )

            return atualizado
              ? { ...presente, arrecadacao: atualizado.arrecadacao }
              : presente
          }),
        )
      } catch (erro) {
        console.error('Erro ao atualizar arrecadação:', erro)
      } finally {
        atualizando = false
      }
    }

    const intervalo = window.setInterval(
      atualizarArrecadacao,
      15000,
    )

    return () => {
      ativo = false
      window.clearInterval(intervalo)
    }
  }, [presentes])


  return (
    <section className="mt-10" aria-labelledby="titulo-lista" aria-busy={carregando}>
      <h2 id="titulo-lista" className="mb-5 font-serif text-2xl text-[#201d19]">
        Presentes de {formando.nome}
      </h2>

      {carregando ? (
        <div>
          <span role="status" className="sr-only">Carregando presentes...</span>
          <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="overflow-hidden border border-[#e2dbcf] bg-white">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="p-5">
                  <Skeleton className="h-7 w-4/5" />
                  <Skeleton className="mt-2 h-4 w-full" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                  <Skeleton className="mt-5 h-4 w-1/2" />
                  <Skeleton className="mt-3 h-2 w-full rounded-full" />
                  <div className="mt-3 flex justify-between gap-4">
                    <Skeleton className="h-3 w-2/5" />
                    <Skeleton className="h-3 w-2/5" />
                  </div>
                  <Skeleton className="mt-5 h-11 w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : erro ? (
        <div role="alert">
          <p>Não foi possível carregar esta lista.</p>
          <button
            type="button"
            onClick={() => setTentativa(valor => valor + 1)}
            className="mt-3 underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : presentes.length === 0 ? (
        <EmptyState
          icon={Gift}
          titulo="Presentes a caminho"
          descricao="Este formando ainda não possui presentes disponíveis para contribuição."
          acao={contribuicaoBloqueada ? undefined : {
            texto: 'Escolher outro formando',
            onClick: aoEscolherOutro,
          }}
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {presentes.map(presente => (
            <li
              key={presente.id}
              className="cv-presente overflow-hidden border border-[#e2dbcf] bg-white"
            >
              {presente.imagem_url && (
                <div className="overflow-hidden">
                <img
                  src={presente.imagem_url}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
                </div>
              )}
              <div className="p-5">
                <h3 className="break-words font-serif text-xl text-[#201d19]">
                  {presente.titulo}
                </h3>
                {presente.descricao && (
                  <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#686157]">
                    {presente.descricao}
                  </p>
                )}

                {presente.arrecadacao ? (
                  <ProgressoArrecadacao
                    meta={presente.arrecadacao.valor_meta}
                    arrecadado={presente.arrecadacao.valor_arrecadado}
                    disponivel={presente.arrecadacao.valor_disponivel}
                    percentual={presente.arrecadacao.percentual_arrecadado}
                  />
                ) : (
                  <p className="mt-4 text-xs text-[#686157]">
                    Arrecadação indisponível.
                  </p>
                )}

                {presente.arrecadacao?.ambiente === 'teste' && (
                  <p className="mt-3 text-xs text-amber-700">Simulação de arrecadação — não realize pagamentos.</p>
                )}
                {presenteSelecionadoId === presente.id ? (
                  <div className="mt-5 border-t border-[#e2dbcf] pt-4">
                    {valorConfirmado !== null ? (
                      <div aria-live="polite">
                        <h4 className="font-serif text-lg text-[#201d19]">
                          Confira sua contribuição
                        </h4>

                        <dl className="mt-3 space-y-2 text-sm">
                          {[
                            ['Formando', formando.nome],
                            ['Presente', presente.titulo],
                            ['Valor', (valorConfirmado / 100).toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            })],
                          ].map(([rotulo, conteudo]) => (
                            <div key={rotulo}>
                              <dt className="text-[#686157]">{rotulo}</dt>
                              <dd className="break-words font-medium text-[#201d19]">{conteudo}</dd>
                            </div>
                          ))}
                        </dl>

                        <Confirmacao
                          presenteId={presente.id}
                          valorCentavos={valorConfirmado}
                          ambiente={presente.arrecadacao?.pix_disponivel ? presente.arrecadacao.ambiente : 'desativado'}
                          onBloqueioAlterado={setContribuicaoBloqueada}
                          onRegistrada={pix => {
                            aoGerarPix(presente.titulo, pix)
                            setPresenteSelecionadoId(null)
                            setValorConfirmado(null)
                            setValor('')
                          }}
                        />

                        <button
                          type="button"
                          disabled={contribuicaoBloqueada}
                          onClick={() => setValorConfirmado(null)}
                          className="mt-4 text-sm underline"
                        >
                          Alterar valor
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={event => {
                          event.preventDefault()
                          const centavos = lerCentavos(valor)

                          if (centavos === null) {
                            setErroValor('Informe um valor maior que zero, como 50,90.')
                            return
                          }

                          if (!presente.arrecadacao?.pix_disponivel) {
                            setErroValor('Pix indisponível ou saldo abaixo do mínimo de R$ 5,00.')
                            return
                          }

                          const limiteCentavos = Math.round(
                            presente.arrecadacao.valor_disponivel * 100,
                          )

                          if (presente.arrecadacao.ambiente === 'producao' && (centavos < 500 || centavos > 500000)) {
                            setErroValor('Escolha um valor entre R$ 5,00 e R$ 5.000,00.')
                            return
                          }
                          if (centavos > limiteCentavos) {
                            const limiteFormatado =
                              presente.arrecadacao.valor_disponivel.toLocaleString('pt-BR', {
                                style: 'currency',
                                currency: 'BRL',
                              })

                            setErroValor(
                              `O valor máximo disponível é de ${limiteFormatado}.`,
                            )
                            return
                          }

                          setErroValor('')
                          setUsarMarketplace(presente.arrecadacao.marketplace===true)
                           setValorConfirmado(centavos)
                        }}
                      >
                        <label htmlFor={`valor-${presente.id}`} className="mb-2 block text-sm">
                          Valor da contribuição (R$)
                        </label>

                        <input
                          id={`valor-${presente.id}`}
                          type="text"
                          inputMode="decimal"
                          autoFocus
                          placeholder="Ex.: 50,90"
                          value={valor}
                          aria-invalid={Boolean(erroValor)}
                          aria-describedby={erroValor ? `erro-${presente.id}` : undefined}
                          onChange={event => {
                            const digitado = event.target.value
                            if (/^\d*(?:[,.]\d{0,2})?$/.test(digitado)) {
                              setValor(digitado)
                              setErroValor('')
                            }
                          }}
                          className="w-full rounded-sm border border-[#c7bcaa] bg-white px-4 py-3"
                        />

                        {erroValor && (
                          <p id={`erro-${presente.id}`} role="alert" className="mt-2 text-sm text-red-700">
                            {erroValor}
                          </p>
                        )}

                        <button
                          type="submit"
                          className="mt-4 rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white"
                        >
                          Revisar contribuição
                        </button>
                      </form>
                    )}

                    <button
                      type="button"
                      disabled={contribuicaoBloqueada}
                      onClick={() => {
                        setPresenteSelecionadoId(null)
                        setValorConfirmado(null)
                        setErroValor('')
                        setValor('')
                      }}
                      className="mt-3 block text-sm text-[#686157] underline"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={
                      contribuicaoBloqueada ||
                      !presente.arrecadacao?.pix_disponivel ||
                      presente.arrecadacao.valor_disponivel <= 0
                    }
                    onClick={() => {
                      setValor('')
                      setValorConfirmado(null)
                      setErroValor('')
                      setPresenteSelecionadoId(presente.id)
                    }}
                    className="mt-5 w-full rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white transition-colors hover:bg-[#413a31] disabled:cursor-not-allowed disabled:bg-[#eae4d9] disabled:text-[#686157]"
                  >
                    {!presente.arrecadacao?.pix_disponivel
                      ? 'Pix indisponível'
                      : presente.arrecadacao.valor_arrecadado >=
                        presente.arrecadacao.valor_meta
                        ? 'Meta atingida'
                        : presente.arrecadacao.valor_disponivel <= 0
                          ? 'Meta atingida'
                          : 'Escolher presente'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Presentes() {
  const [formandos, setFormandos] = useState<Formando[]>([])
  const [selecionadoId, setSelecionadoId] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [contribuicaoBloqueada, setContribuicaoBloqueada] =
    useState(false)

  const [registro, setRegistro] = useState<{
    formandoNome: string
    titulo: string
    pix: ContribuicaoPix
  } | null>(null)
  const [idEmAcompanhamento, setIdEmAcompanhamento] = useState(
    () => new URLSearchParams(window.location.search).get('contribuicao'),
  )
  const [metodo, setMetodo] = useState(() => new URLSearchParams(window.location.search).get('metodo'))
  const [ultimaContribuicao, setUltimaContribuicao] = useState(() => {
    try { return sessionStorage.getItem('pix-direto:ultima') } catch { return null }
  })
  const [modalAberto, setModalAberto] = useState(Boolean(idEmAcompanhamento))
  const [recuperandoPix, setRecuperandoPix] = useState(Boolean(idEmAcompanhamento))
  const [avisoRecuperacao, setAvisoRecuperacao] = useState('')
  const [podeEnviarComprovante, setPodeEnviarComprovante] = useState(false)
  const [bloquearQr, setBloquearQr] = useState(() => {
    try { return !!idEmAcompanhamento && sessionStorage.getItem('pix-direto:envio:'+idEmAcompanhamento) === '1' } catch { return true }
  })
  const [codigoRecuperacao, setCodigoRecuperacao] = useState('')
  const [erroCodigo, setErroCodigo] = useState('')
  const [avisoCodigo, setAvisoCodigo] = useState('')
  const idAtual = useRef(idEmAcompanhamento)
  const bloqueioLista = contribuicaoBloqueada || Boolean(idEmAcompanhamento)

  function abrirRecuperacao(id: string, semQr: boolean) {
    const url = new URL(window.location.href)
    url.searchParams.set('contribuicao',id)
    url.searchParams.set('metodo','pix_direto')
    window.history.replaceState(window.history.state,'',url)
    idAtual.current=id
    setIdEmAcompanhamento(id)
    setMetodo('pix_direto')
    setRegistro(null)
    setPodeEnviarComprovante(false)
    setAvisoRecuperacao('')
    setRecuperandoPix(true)
    setBloquearQr(semQr)
    setModalAberto(true)
  }
  function recuperarCodigo() {
    const dados=interpretarRecuperacaoPix(codigoRecuperacao)
    if (!dados) { setErroCodigo('Código de recuperação inválido.'); return }
    try {
      sessionStorage.setItem('pix-direto:token:'+dados.id,dados.token)
      sessionStorage.setItem('pix-direto:envio:'+dados.id,'1')
      sessionStorage.setItem('pix-direto:ultima',dados.id)
      setUltimaContribuicao(dados.id)
      setCodigoRecuperacao('');setErroCodigo('')
      abrirRecuperacao(dados.id,true)
    } catch { setErroCodigo('Não foi possível guardar a recuperação nesta aba.') }
  }
  async function copiarRecuperacao(id: string) {
    try {
      const codigo=codigoRecuperacaoPix(id,sessionStorage.getItem('pix-direto:token:'+id)??'')
      if (!codigo) throw new Error()
      await navigator.clipboard.writeText(codigo)
      setAvisoCodigo('Código copiado. Guarde-o em local privado; não compartilhe.')
    } catch { setAvisoCodigo('Não foi possível copiar o código nesta aba.') }
  }
  function voltarAosPresentes() {
    // Retirar apenas a referência de acompanhamento; não cancelar o pagamento.
    const url = new URL(window.location.href)
    url.searchParams.delete('contribuicao')
    url.searchParams.delete('metodo')
    window.history.replaceState(window.history.state, '', url)
    idAtual.current = null
    setIdEmAcompanhamento(null)
    setMetodo(null)
    setRegistro(null)
    setAvisoCodigo('')
    setPodeEnviarComprovante(false)
    setBloquearQr(false)
    setAvisoRecuperacao('')
    setRecuperandoPix(false)
    setModalAberto(false)
    window.requestAnimationFrame(() => document.getElementById('formando')?.focus({ preventScroll: true }))
  }

  useEffect(() => {
    if (!idEmAcompanhamento) return

    let ativo = true
    let consultando = false
    let encerrado = false

    async function recuperarPix(id: string) {

      if (consultando || encerrado || idAtual.current !== id) return
      consultando = true

      try {
        const token = sessionStorage.getItem(metodo === 'pix_direto' ? `pix-direto:token:${id}` : `pix:token:${id}`)

        if (!token) {
          setAvisoRecuperacao(
            'Abra esta contribuição na mesma aba em que você gerou o Pix.',
          )
          return
        }

        const { data, error } = await supabase.functions.invoke(
          metodo === 'pix_direto' ? 'pix-direto' : metodo === 'mercado_pago' && marketplaceHomologacao ? 'mp-marketplace-checkout' : 'consultar-contribuicao',
          { body: { contribuicao_id: id, recuperacao_token: token, ...(metodo === 'pix_direto' || metodo === 'mercado_pago' ? { acao: 'consultar' } : {}) } },
        )

        if (!ativo || idAtual.current !== id) return

        if (error || !data || data.contribuicao_id !== id) {
          setPodeEnviarComprovante(false)
          setAvisoRecuperacao(
            'Não foi possível consultar a contribuição. Atualize a página para tentar novamente.',
          )
          return
        }

        if (metodo === 'pix_direto') {
          if (data.metodo !== 'pix_direto' || !['teste', 'producao'].includes(data.ambiente)) {
            setAvisoRecuperacao('Não foi possível confirmar os dados da contribuição.')
            return
          }
          const comprovante = data.comprovante_status
          setPodeEnviarComprovante(false)
          if (data.status === 'recebido_informado') {
            setRegistro(null)
            setAvisoRecuperacao(data.ambiente === 'teste'
              ? 'Simulação de recebimento registrada.'
              : comprovante === 'aprovado' ? 'A administração confirmou o recebimento. Obrigado pela contribuição!'
                : 'Recebimento registrado no histórico. Não pague novamente.')
            return
          }
          if (data.status === 'cancelado') {
            setRegistro(null)
            setAvisoRecuperacao('O registro foi cancelado pela administração. Isso não representa estorno ou cancelamento bancário. Se já pagou, procure o suporte.')
            return
          }
          if (!['nenhum','pendente','rejeitado','aprovado'].includes(comprovante)) {
            setRegistro(null)
            setAvisoRecuperacao('Não foi possível verificar a situação do comprovante. Não pague novamente.')
            return
          }
          if (comprovante === 'pendente' || comprovante === 'aprovado') {
            setRegistro(null)
            setAvisoRecuperacao('Comprovante recebido. Aguarde a análise administrativa. Não pague novamente.')
            return
          }
          if (!['aguardando_pagamento','prazo_encerrado'].includes(data.status)) {
            setRegistro(null)
            setAvisoRecuperacao('Não foi possível confirmar a situação da contribuição.')
            return
          }
          setPodeEnviarComprovante(true)
          if (comprovante === 'rejeitado' || data.status === 'prazo_encerrado' || typeof data.qr_code !== 'string' || !data.qr_code) {
            setRegistro(null)
            setAvisoRecuperacao(comprovante === 'rejeitado'
              ? 'O comprovante anterior não foi aprovado. Envie outro comprovante válido ou fale com o suporte. Não pague novamente.'
              : 'O código Pix não está mais disponível. Se já pagou, envie o comprovante abaixo. Não pague novamente.')
            return
          }
          if (typeof data.valor !== 'string' || !/^\d+\.\d{2}$/.test(data.valor) ||
              Number(data.valor) <= 0 || typeof data.txid !== 'string' || typeof data.nome_recebedor !== 'string') {
            setAvisoRecuperacao('Não foi possível confirmar os dados deste Pix.')
            return
          }
          setAvisoRecuperacao('')
          setRegistro({
            formandoNome: data.formando_nome,
            titulo: data.presente_titulo,
            pix: {
              contribuicao_id: id, metodo: 'pix_direto', ambiente: data.ambiente,
              status: 'aguardando_pagamento', valor: data.valor, qr_code: data.qr_code,
              qr_code_base64: null, pix_expira_em: typeof data.pix_expira_em === 'string' ? data.pix_expira_em : null, txid: data.txid,
              nome_recebedor: data.nome_recebedor,
            },
          })
          return
        }

        if (metodo === 'mercado_pago' && (!marketplaceHomologacao || data.metodo!=='mercado_pago' || data.ambiente!=='teste')) {
          setRegistro(null)
          setAvisoRecuperacao('Não foi possível confirmar os dados do Mercado Pago.')
          return
        }
        if (data.status === 'pago') {
          encerrado = true
          setRegistro(null)
          setAvisoRecuperacao('Pagamento confirmado. Obrigado pela contribuição!')
          return
        }

        if (data.status === 'cancelado' || data.status === 'reembolsado') {
          setAvisoRecuperacao(
            data.status === 'cancelado'
              ? 'Esta contribuição foi cancelada.'
              : 'Esta contribuição foi reembolsada.',
          )
          return
        }

        if (metodo === 'mercado_pago' && ['em_revisao','em_disputa','reembolso_parcial','em_processamento'].includes(data.status)) {
          setRegistro(null)
          setAvisoRecuperacao(({em_revisao:'Pagamento em revisão pelo provedor.',em_disputa:'Pagamento em disputa. Entre em contato com o suporte.',reembolso_parcial:'Pagamento parcialmente reembolsado.',em_processamento:'Aguardando conciliação. Não gere outro Pix.'} as Record<string,string>)[data.status])
          return
        }

        const expiracao = Date.parse(data.pix_expira_em ?? '')

        if (
          data.status === 'expirado' ||
          (data.status === 'aguardando_pagamento' && expiracao <= Date.now())
        ) {
          setAvisoRecuperacao('O prazo para pagar este Pix terminou.')
          return
        }

        if (
          data.status !== 'aguardando_pagamento' ||
          !data.pix_copia_cola ||
          !Number.isFinite(expiracao)
        ) {
          setAvisoRecuperacao(
            'O Pix ainda não está disponível. Atualize a página em instantes para consultar a mesma contribuição.',
          )
          return
        }

        const valor = Number(data.valor)

        if (data.ambiente !== 'teste' || !Number.isFinite(valor) || valor <= 0) {
          setAvisoRecuperacao('Não foi possível confirmar os dados deste Pix.')
          return
        }

        setAvisoRecuperacao('')
        setRegistro({
          formandoNome: data.formando_nome,
          titulo: data.presente_titulo,
          pix: {
            contribuicao_id: id,
            ambiente: 'teste',
            metodo: metodo === 'mercado_pago' ? 'mercado_pago' : undefined,
            status: 'aguardando_pagamento',
            valor: valor.toFixed(2),
            qr_code: data.pix_copia_cola,
            qr_code_base64: null,
            pix_expira_em: data.pix_expira_em,
          },
        })
      } catch {
        if (ativo && idAtual.current === id) {
          setAvisoRecuperacao(
            'Falha ao recuperar o Pix. Atualize a página para tentar novamente.',
          )
        }
      } finally {
        consultando = false
        if (ativo && idAtual.current === id) setRecuperandoPix(false)
      }
    }

    void recuperarPix(idEmAcompanhamento)

    const intervalo = window.setInterval(() => {
      void recuperarPix(idEmAcompanhamento)
    }, 10_000)

    return () => {
      ativo = false
      window.clearInterval(intervalo)
    }
  }, [idEmAcompanhamento, metodo])

  useEffect(() => {
    let atual = true

    async function carregar() {
      setCarregando(true)
      setErro(false)

      try {
        const { data, error } = await supabase
          .rpc('listar_formandos_publicos')
          .order('nome', { ascending: true })

        if (error) throw error
        if (atual) setFormandos(data ?? [])
      } catch {
        if (atual) setErro(true)
      } finally {
        if (atual) setCarregando(false)
      }
    }

    void carregar()
    return () => { atual = false }
  }, [tentativa])

  const selecionado = formandos.find(formando => formando.id === selecionadoId)

  useEffect(() => {
    if (!contribuicaoBloqueada) return

    function impedirSaida(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', impedirSaida)

    return () => {
      window.removeEventListener('beforeunload', impedirSaida)
    }
  }, [contribuicaoBloqueada])

  return (
    <main className="min-h-screen bg-[#f5f1e9] px-5 pb-20 pt-32 text-[#201d19]">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 text-center">
          <h1 className="font-serif text-4xl sm:text-5xl">Nossos presentes</h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#686157]">
            Escolha um formando para conhecer sua lista de presentes. No Pix direto, o saldo é atualizado após a aprovação administrativa; códigos gerados não reservam valores.
          </p>
        </header>

        {!idEmAcompanhamento && !contribuicaoBloqueada && <details className="mx-auto mb-6 max-w-lg text-sm">
          <summary className="cursor-pointer">Recuperar contribuição Pix</summary>
          <form className="mt-3 grid gap-2" onSubmit={e=>{e.preventDefault();recuperarCodigo()}}>
            <label htmlFor="pix-recuperacao">Código de recuperação salvo anteriormente</label>
            <input id="pix-recuperacao" type="password" autoComplete="off" spellCheck={false} maxLength={101}
              className="w-full rounded border px-3 py-2" value={codigoRecuperacao} onChange={e=>{setCodigoRecuperacao(e.target.value);setErroCodigo('')}}/>
            <button type="submit" className="rounded border px-3 py-2" disabled={!codigoRecuperacao.trim()}>Consultar contribuição</button>
            {erroCodigo&&<p role="alert">{erroCodigo}</p>}
          </form>
        </details>}
        {carregando ? (
          <div className="mx-auto max-w-lg" role="status">
            <span className="sr-only">Carregando formandos...</span>
            <p aria-hidden="true" className="mb-2 block text-sm">Lista do formando</p>
            <div aria-hidden="true" className="w-full rounded-sm border border-[#c7bcaa] bg-white px-4 py-3">
              <Skeleton className="h-6 w-2/3" />
            </div>
          </div>
        ) : erro ? (
          <div role="alert" className="text-center">
            <p>Não foi possível carregar os formandos.</p>
            <button
              type="button"
              onClick={() => setTentativa(valor => valor + 1)}
              className="mt-3 underline"
            >
              Tentar novamente
            </button>
          </div>
        ) : formandos.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            titulo="Em breve, novas conquistas"
            descricao="Ainda não há formandos disponíveis. Volte em breve para celebrar com nossa turma."
          />
        ) : (
          <div className="mx-auto max-w-lg">
            <label htmlFor="formando" className="mb-2 block text-sm">
              Lista do formando
            </label>
            <select
              id="formando"
              value={selecionadoId}
              disabled={bloqueioLista}
              onChange={event => {
                if (!bloqueioLista) {
                  setSelecionadoId(event.target.value)
                }
              }}
              className="w-full rounded-sm border border-[#c7bcaa] bg-white px-4 py-3 focus:border-[#a1844f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Selecione um formando</option>
              {formandos.map(formando => (
                <option key={formando.id} value={formando.id}>
                  {formando.nome} — {formando.curso}
                </option>
              ))}
            </select>
          </div>
        )}

        {selecionado && (
          <ListaDePresentes
            key={selecionado.id}
            formando={selecionado}
            aoEscolherOutro={() => {
              if (!bloqueioLista) {
                setSelecionadoId('')
                document.getElementById('formando')?.focus()
              }
            }}
            aoGerarPix={(titulo, pix) => {
              const url = new URL(window.location.href)
              url.searchParams.set('contribuicao', pix.contribuicao_id)
              if (pix.metodo === 'pix_direto') {
                url.searchParams.set('metodo', 'pix_direto')
                setUltimaContribuicao(pix.contribuicao_id)
                try { sessionStorage.setItem('pix-direto:ultima',pix.contribuicao_id) } catch { /* consulta atual permanece disponível */ }
              }
              else if(pix.metodo==='mercado_pago') url.searchParams.set('metodo','mercado_pago')
              else url.searchParams.delete('metodo')
              window.history.replaceState(window.history.state, '', url)
              idAtual.current = pix.contribuicao_id
              setIdEmAcompanhamento(pix.contribuicao_id)
              setMetodo(pix.metodo ?? null)
              setRegistro({ titulo, formandoNome: selecionado.nome, pix })
              setPodeEnviarComprovante(pix.metodo === 'pix_direto')
              setBloquearQr(false)
              setAvisoRecuperacao('')
              setRecuperandoPix(false)
              setModalAberto(true)
              setContribuicaoBloqueada(false)
            }}
            contribuicaoBloqueada={bloqueioLista}
            setContribuicaoBloqueada={setContribuicaoBloqueada}
          />
        )}
      </div>

      {!idEmAcompanhamento && ultimaContribuicao && (
        <button type="button" className="cv-pix-reabrir" onClick={() => {
          let semQr=true
          try { semQr=sessionStorage.getItem('pix-direto:envio:'+ultimaContribuicao)==='1' } catch { /* bloqueia o QR */ }
          abrirRecuperacao(ultimaContribuicao,semQr)
        }}><QrCode size={19} aria-hidden="true"/> Consultar último Pix</button>
      )}
      {idEmAcompanhamento && !modalAberto && (
        <button type="button" autoFocus className="cv-pix-reabrir" onClick={() => setModalAberto(true)}>
          <QrCode size={19} aria-hidden="true" />
          Ver minha contribuição
        </button>
      )}

      {idEmAcompanhamento && modalAberto && (
        <ModalPix
          titulo={registro && !avisoRecuperacao ? 'Pagamento via Pix' : 'Sua contribuição'}
          subtitulo={registro && !avisoRecuperacao ? `${registro.titulo} · Para ${registro.formandoNome}` : undefined}
          onFechar={() => setModalAberto(false)}
        >
          {recuperandoPix || avisoRecuperacao ? (
            <p className="cv-pix-notice" role="status">
              {recuperandoPix ? 'Recuperando seu Pix...' : avisoRecuperacao}
            </p>
          ) : registro && !bloquearQr ? (
            <PagamentoPix
              key={registro.pix.contribuicao_id}
              valor={Number(registro.pix.valor)}
              qrCode={registro.pix.qr_code}
              qrCodeBase64={registro.pix.qr_code_base64 ?? ''}
              expiraEm={registro.pix.pix_expira_em ?? undefined}
              metodo={registro.pix.metodo}
              txid={registro.pix.txid}
              nomeRecebedor={registro.pix.nome_recebedor}
              ambiente={registro.pix.ambiente}
            />
          ) : null}

          {metodo === 'pix_direto' && podeEnviarComprovante && !recuperandoPix && (
            <EnviarComprovantePix key={idEmAcompanhamento} id={idEmAcompanhamento}
              aoIniciar={() => {
                setBloquearQr(true)
                try { sessionStorage.setItem('pix-direto:envio:'+idEmAcompanhamento,'1') } catch { /* mantém bloqueio em memória */ }
              }}
              aoEnviar={() => {
                setPodeEnviarComprovante(false)
                setRegistro(null)
                setAvisoRecuperacao('Comprovante recebido. Aguarde a análise administrativa. Não pague novamente.')
              }} />
          )}

          {metodo==='pix_direto' && !recuperandoPix && <div className="mt-3 space-y-1">
            <button type="button" className="cv-pix-back" onClick={()=>void copiarRecuperacao(idEmAcompanhamento)}>Copiar código privado de recuperação</button>
            <p className="cv-pix-hint">Guarde o código para consultar sua contribuição em outra aba ou dispositivo. Não o compartilhe.</p>
            {avisoCodigo&&<p role="status" className="text-sm">{avisoCodigo}</p>}
          </div>}
          {(avisoRecuperacao || bloquearQr || (registro && registro.pix.metodo === 'pix_direto')) && (
            <div className="cv-pix-dialog-footer">
              <button type="button" onClick={voltarAosPresentes} className="cv-pix-back">
                Voltar aos presentes
              </button>
            </div>
          )}
        </ModalPix>
      )}
    </main>
  )
}