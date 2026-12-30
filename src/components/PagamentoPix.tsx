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
    <section className="cv-pix-payment" aria-label="Dados para pagamento">
      {ambiente === 'teste' && (
        <p className="cv-pix-test" role="status">Ambiente de teste. Não realize pagamentos reais.</p>
      )}

      <div className="cv-pix-payment-grid">
        <div className="cv-pix-amount">
          <p>Valor da contribuição</p>
          <strong>{valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
          {metodo !== 'pix_direto' && tempoRestante !== null && !expirado && (
            <p className="cv-pix-timer">Tempo restante: <span role="timer" aria-live="off">{formatarTempo(tempoRestante)}</span></p>
          )}
        </div>

        <div className="cv-pix-code">
          {!expirado ? (
            <>
              {qrCode && (
                <div className="cv-pix-qr">
                  {qrCodeBase64 ? (
                    <img src={`data:image/png;base64,${qrCodeBase64}`} alt="QR Code para pagamento via Pix" />
                  ) : (
                    <QRCodeSVG value={qrCode} size={216} marginSize={4}
                      fgColor="#000000" bgColor="#ffffff" role="img" aria-label="QR Code para pagamento via Pix" data-tooltip="QR Code para pagamento via Pix" />
                  )}
                </div>
              )}
              <p className="cv-pix-hint">{ambiente === 'teste'
                ? 'Código fictício para testar a integração.'
                : 'Escaneie no aplicativo do banco ou use o Pix Copia e Cola.'}</p>
              <div className="cv-pix-payload" aria-label="Código Pix">{qrCode}</div>
              <button type="button" onClick={copiarPix} disabled={!qrCode} className="cv-pix-copy" aria-live="polite">
                {copiado ? 'Código copiado!' : 'Copiar código Pix'}
              </button>
              {erro && <p role="alert" className="cv-pix-error">{erro}</p>}
            </>
          ) : (
            <div className="cv-pix-error-panel" role="status">
              <strong>{metodo === 'pix_direto' ? 'Prazo de exibição encerrado' : 'Prazo de pagamento encerrado'}</strong>
              <p>{metodo === 'pix_direto' ? 'Se já pagou, aguarde a conferência. Um código copiado pode continuar válido no banco; não pague novamente.' : 'Aguarde a verificação da situação do pagamento antes de iniciar outra contribuição.'}</p>
            </div>
          )}
        </div>

        <div className="cv-pix-details">
          {!expirado && (
            <div className="cv-pix-status">
              <span aria-hidden="true" />
              {metodo === 'pix_direto' ? 'Aguardando conferência do recebimento' : 'Aguardando pagamento'}
            </div>
          )}
          {metodo === 'pix_direto' && (
            <div className="cv-pix-receiver">
              <p className="cv-pix-label">Recebedor informado</p>
              <p className="cv-pix-receiver-name">{nomeRecebedor}</p>
              {txid && <p className="cv-pix-id">Identificador: {txid}</p>}
              {expiraEm && <p>Exibição até {new Date(expiraEm).toLocaleString('pt-BR')}.</p>}
              <p>{ambiente === 'teste'
                ? 'QR Code fictício, sem destino bancário real.'
                : 'Confira o nome do titular e o valor no aplicativo do banco antes de pagar. Não pague novamente o mesmo código.'}</p>
            </div>
          )}
          <p className="cv-pix-disclaimer">
            {metodo === 'pix_direto'
              ? 'A Celevari não consulta o banco neste fluxo. A contribuição será contabilizada após a conferência do formando. Fechar esta janela não cancela o código.'
              : 'Sua contribuição será contabilizada somente após a confirmação do pagamento. Mantenha esta aba aberta até a confirmação.'}
          </p>
        </div>
      </div>
    </section>
  )
}

export default PagamentoPix
