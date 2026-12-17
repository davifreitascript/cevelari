import { useRef, useState, type FormEvent } from 'react'
import AceiteLegal from './AceiteLegal'
import TurnstilePix from './TurnstilePix'
import { VERSAO_LEGAL } from '../lib/legal'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { ContribuicaoPix } from '../types/pagamento'

interface Props {
  presenteId: string
  valorCentavos: number
  ambiente: 'teste' | 'producao' | 'desativado'
  onRegistrada: (pix: ContribuicaoPix) => void
  onBloqueioAlterado: (bloqueado: boolean) => void
}

async function hash(texto: string) {
  const resultado = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(resultado), byte => byte.toString(16).padStart(2, '0')).join('')
}

export default function ConfirmarContribuicao({ presenteId, valorCentavos, ambiente, onRegistrada, onBloqueioAlterado }: Props) {
  const [aceiteLegal, setAceiteLegal] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [resetCaptcha, setResetCaptcha] = useState(0)
  const [nome, setNome] = useState('')
  const [codigoPiloto, setCodigoPiloto] = useState('')
  const piloto = ambiente === 'producao'
  const pilotoValido = !piloto || (valorCentavos === 100 && /^[0-9a-f]{64}$/.test(codigoPiloto.trim()))
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [referencia, setReferencia] = useState('')
  const [incerto, setIncerto] = useState(false)
  const emEnvio = useRef(false)

  async function registrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (emEnvio.current || incerto || ambiente === 'desativado') return
    if (!aceiteLegal || !turnstileToken) { setErro('Aceite os documentos e conclua a verificação.'); return }
    if (!pilotoValido) { setErro('O piloto aceita apenas R$ 1,00 e o código privado fornecido pela administração.'); return }
    const nomeFinal = nome.trim()
    if (!nomeFinal || nomeFinal.length > 120) { setErro('Informe seu nome.'); return }
    emEnvio.current = true
    setEnviando(true)
    setErro('')
    onBloqueioAlterado(true)
    let id = ''
    try {
      const assinatura = await hash(JSON.stringify({ presenteId, valorCentavos, ambiente, nome: nomeFinal, versao: VERSAO_LEGAL }))
      const chave = 'pix-direto:tentativa:' + presenteId
      let tentativa: { assinatura:string; id:string; token:string } | null = null
      try {
        const salvo = JSON.parse(sessionStorage.getItem(chave) ?? 'null')
        if (salvo?.assinatura === assinatura && /^[a-f0-9-]{36}$/i.test(salvo.id) && /^[a-f0-9]{64}$/.test(salvo.token)) tentativa = salvo
      } catch { /* Cria uma nova tentativa. */ }
      if (!tentativa) {
        const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('')
        tentativa = { assinatura, id:crypto.randomUUID(), token }
        sessionStorage.setItem(chave,JSON.stringify(tentativa))
      }
      id = tentativa.id
      sessionStorage.setItem('pix-direto:token:' + id,tentativa.token)
      setReferencia(id)

      const { data,error } = await supabase.functions.invoke('pix-direto', { body:{
        acao:'criar', ambiente, contribuicao_id:id, presente_id:presenteId, nome:nomeFinal,
        valor_centavos:valorCentavos, recuperacao_token:tentativa.token,
        ...(piloto ? { codigo_piloto: codigoPiloto.trim() } : {}),
        termos_versao:VERSAO_LEGAL, privacidade_versao:VERSAO_LEGAL, aceite_legal:aceiteLegal, turnstile_token:turnstileToken,
      }})
      if (error instanceof FunctionsHttpError) {
        const resposta = await error.context.json().catch(() => null)
        if ([400,403,409,429].includes(error.context.status) || (error.context.status === 503 && resposta?.sem_registro === true)) {
          setErro(typeof resposta?.erro === 'string' ? resposta.erro : 'Não foi possível gerar o Pix.')
          onBloqueioAlterado(false)
          return
        }
      }
      if (error || data?.sucesso !== true || data.metodo !== 'pix_direto' || data.contribuicao_id !== id ||
        data.ambiente !== ambiente || data.status !== 'aguardando_pagamento' ||
        typeof data.valor !== 'string' || !/^\d+\.\d{2}$/.test(data.valor) ||
        Math.round(Number(data.valor)*100) !== valorCentavos ||
        typeof data.qr_code !== 'string' || !data.qr_code || typeof data.txid !== 'string' ||
        typeof data.nome_recebedor !== 'string') throw new Error('Não foi possível confirmar os dados.')
      // Após uma geração confirmada, um novo formulário deverá receber outro ID.
      // O token do registro anterior permanece disponível para recuperação.
      sessionStorage.removeItem(chave)
      setCodigoPiloto('')
      onRegistrada({
        contribuicao_id:id, metodo:'pix_direto', ambiente:data.ambiente, status:'aguardando_pagamento',
        valor:data.valor, qr_code:data.qr_code, qr_code_base64:null, pix_expira_em:null,
        txid:data.txid, nome_recebedor:data.nome_recebedor,
      })
    } catch {
      setErro(id ? 'Não foi possível confirmar a geração. Consulte a mesma tentativa antes de gerar outra.' : 'Não foi possível preparar a solicitação.')
      setIncerto(Boolean(id))
      onBloqueioAlterado(Boolean(id))
    } finally {
      setTurnstileToken('')
      setResetCaptcha(n => n + 1)
      emEnvio.current = false
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={registrar} className="mt-5">
      <fieldset disabled={enviando || incerto || ambiente === 'desativado'} className="space-y-4">
        <label className="block text-sm">
          Seu nome
          <input required maxLength={120} autoComplete="name" value={nome}
            onChange={event => setNome(event.target.value)}
            className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2 disabled:opacity-60"/>
        </label>
        <p className="text-xs leading-5 text-[#686157]">{ambiente === 'teste' ? 'Simulação com código fictício. Não realize pagamentos reais.' : ambiente === 'producao' ? 'O Pix será destinado diretamente ao formando, que informará o recebimento após conferir sua conta bancária.' : 'O Pix está temporariamente indisponível.'}</p>
        {piloto && (
          <div className="space-y-2">
            <p className="text-xs leading-5 text-[#686157]">
              Piloto restrito: somente uma contribuição de R$ 1,00.
              {valorCentavos !== 100 && ' Volte e selecione R$ 1,00.'}
            </p>
            <label className="block text-sm">
              Código privado do piloto
              <input type="password" required autoComplete="off" autoCapitalize="none" spellCheck={false}
                maxLength={64} value={codigoPiloto} onChange={event => setCodigoPiloto(event.target.value)}
                className="mt-1 block w-full rounded-sm border border-[#c7bcaa] px-3 py-2 disabled:opacity-60" />
            </label>
          </div>
        )}
        <AceiteLegal checked={aceiteLegal} onChange={setAceiteLegal} disabled={enviando || incerto} />
        {ambiente !== 'desativado' && !incerto && <TurnstilePix onToken={setTurnstileToken} reset={resetCaptcha} />}
        {erro && !incerto && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <button type="submit" disabled={!aceiteLegal || !turnstileToken || !pilotoValido} className="w-full rounded-sm bg-[#201d19] px-5 py-3 text-sm text-white disabled:opacity-50">
          {enviando ? 'Gerando Pix...' : incerto ? 'Verificação necessária' : 'Gerar pagamento Pix'}
        </button>
      </fieldset>
      {incerto && (
        <div role="alert" className="mt-4 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <p>{erro}</p>
          {referencia && <a href={'/presentes?metodo=pix_direto&contribuicao='+encodeURIComponent(referencia)}
            onClick={() => onBloqueioAlterado(false)} className="inline-block underline">Consultar tentativa</a>}
          <p className="break-all text-xs">Referência: {referencia}</p>
        </div>
      )}
    </form>
  )
}
