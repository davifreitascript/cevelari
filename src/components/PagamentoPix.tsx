import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

interface PagamentoPixProps {
  valor: number
  qrCode: string
  qrCodeBase64?: string
  expiraEm?: string
  ambiente?: 'teste' | 'producao'
  metodo?: 'mercado_pago' | 'pix_direto'
  txid?: string
  nomeRecebedor?: string
}

function calcularTempoRestante(expiraEm?: string) {
  if (!expiraEm) return null

  const expiracao = Date.parse(expiraEm)

  if (!Number.isFinite(expiracao)) return 0

  return Math.max(
    0,
    Math.ceil((expiracao - Date.now()) / 1000),
  )
}

function formatarTempo(segundos: number) {
  const minutos = Math.floor(segundos / 60)
  const restante = segundos % 60

  return `${String(minutos).padStart(2, '0')}:${String(restante).padStart(2, '0')}`
}

function PagamentoPix({
  valor,
  qrCode,
  qrCodeBase64,
  expiraEm,
  ambiente,
  metodo,
  txid,
  nomeRecebedor,
}: PagamentoPixProps) {
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState('')
  const [tempoRestante, setTempoRestante] = useState(
    () => calcularTempoRestante(expiraEm),
  )

  const expirado = tempoRestante === 0

  useEffect(() => {
    function atualizarTempo() {
      setTempoRestante(calcularTempoRestante(expiraEm))
    }

    atualizarTempo()

    if (!expiraEm) return

    const intervalo = window.setInterval(
      atualizarTempo,
      1000,
    )

    return () => window.clearInterval(intervalo)
  }, [expiraEm])

  async function copiarPix() {
    if (
      !qrCode ||
      calcularTempoRestante(expiraEm) === 0
    ) return

    try {
      await navigator.clipboard.writeText(qrCode)
      setCopiado(true)
      setErro('')
    } catch {
      setErro('Não foi possível copiar o código Pix.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-[#ded8cd] bg-white p-5 text-center shadow-sm sm:p-8">

      <span className="text-xs uppercase tracking-[0.2em] text-[#a68a54]">
        Pagamento via Pix
      </span>

      {ambiente === 'teste' && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          Ambiente de teste. Não realize pagamentos reais.
        </div>
      )}

      <h2 className="mt-3 font-serif text-2xl text-[#201e1a]">
        Finalize sua contribuição
      </h2>

      <p className="mt-5 text-sm text-gray-500">
        Valor da contribuição
      </p>

      <p className="mt-1 text-3xl font-semibold text-[#201e1a] sm:text-4xl">
        {valor.toLocaleString('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        })}
      </p>

      {metodo === 'pix_direto' && (
        <div className="mt-5 space-y-2 rounded-lg border border-[#ded8cd] bg-[#f5f1e9] p-4 text-left">
          <p className="text-xs text-[#686157]">Recebedor informado</p>
          <p className="break-words text-sm font-medium text-[#201e1a]">{nomeRecebedor}</p>
          {txid && <p className="break-all text-xs text-[#686157]">Identificador: {txid}</p>}
          <p className="text-xs leading-5 text-[#686157]">{ambiente === 'teste'
            ? 'QR Code fictício para testar o formato, sem destino bancário real.'
            : 'Confira o nome do titular e o valor no aplicativo do banco antes de pagar. Não pague novamente o mesmo código.'}</p>
        </div>
      )}

      {tempoRestante !== null && !expirado && (
        <div className="mt-5 rounded-lg bg-[#f5f1e9] p-3">
          <p className="text-xs text-[#686157]">
            Tempo restante para pagamento
          </p>

          <p className="mt-1 text-xl font-semibold tabular-nums text-[#201e1a]">
            {formatarTempo(tempoRestante)}
          </p>
        </div>
      )}

      {!expirado ? (
        <>
          {qrCode && (
            <div className="mx-auto my-6 w-full max-w-[240px] rounded-xl border border-gray-200 bg-white p-3">
              {qrCodeBase64 ? (
                <img
                  src={`data:image/png;base64,${qrCodeBase64}`}
                  alt="QR Code para pagamento via Pix"
                  className="h-auto w-full"
                />
              ) : (
                <QRCodeSVG
                  value={qrCode}
                  size={216}
                  marginSize={4}
                  title="QR Code para pagamento via Pix"
                  className="h-auto w-full"
                />
              )}
            </div>
          )}

          <p className="my-4 text-sm leading-relaxed text-gray-500">
            {ambiente === 'teste'
              ? 'Código gerado para testar a integração.'
              : 'Abra o aplicativo do seu banco e escaneie o QR Code ou utilize o Pix Copia e Cola.'}
          </p>

          <div className="rounded-lg border border-gray-200 bg-[#f5f1e9] p-3">
            <p className="truncate text-xs text-gray-600">
              {qrCode}
            </p>
          </div>

          <button
            type="button"
            onClick={copiarPix}
            disabled={!qrCode}
            className="mt-3 w-full rounded-lg bg-[#201e1a] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#38342d] disabled:opacity-50"
          >
            {copiado
              ? 'Código copiado!'
              : 'Copiar código Pix'}
          </button>

          {erro && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {erro}
            </p>
          )}

          <div className="mt-6 flex items-center justify-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />

            <p className="text-sm text-amber-700">
              {metodo === 'pix_direto' ? 'Aguardando conferência do recebimento' : 'Aguardando pagamento'}
            </p>
          </div>
        </>
      ) : (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="font-medium text-red-800">
            Prazo de pagamento encerrado
          </p>

          <p className="mt-2 text-xs leading-5 text-red-700">
            Aguarde a verificação da situação do pagamento
            antes de iniciar outra contribuição.
          </p>
        </div>
      )}

      <p className="mt-5 border-t border-[#ded8cd] pt-4 text-xs leading-5 text-[#686157]">
        {metodo === 'pix_direto'
          ? 'A Celevari não consulta o banco neste fluxo. O recebimento será contabilizado após o formando registrar a conferência. O código estático não é cancelado ao fechar esta tela.'
          : 'Sua contribuição será contabilizada na arrecadação somente após a confirmação do pagamento.'}
      </p>

    </section>
  )
}

export default PagamentoPix