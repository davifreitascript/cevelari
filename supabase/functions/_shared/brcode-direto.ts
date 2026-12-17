export function crc16(valor: string): string {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(valor)) {
    crc ^= byte << 8
    for (let i = 0; i < 8; i++) crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function campo(id: string, valor: string): string {
  const tamanho = new TextEncoder().encode(valor).length
  if (!/^\d{2}$/.test(id) || tamanho < 1 || tamanho > 99 || !/^[\x20-\x7e]+$/.test(valor)) {
    throw new Error('Campo BR Code inválido.')
  }
  return id + String(tamanho).padStart(2, '0') + valor
}

export function formatarCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos) || centavos < 1 || centavos > 999999999999) throw new Error('Valor inválido.')
  return String(Math.floor(centavos / 100)) + '.' + String(centavos % 100).padStart(2, '0')
}

export function gerarBRCode(dados: {
  chave: string
  titular: string
  cidade: string
  valorCentavos: number
  txid: string
}): string {
  const { chave, titular, cidade, valorCentavos, txid } = dados
  if (!/^[\x21-\x7e]{1,77}$/.test(chave) ||
    !/^[A-Z0-9 .'-]{1,25}$/.test(titular) ||
    !/^[A-Z0-9 .'-]{1,15}$/.test(cidade) ||
    !/^[A-Za-z0-9]{1,25}$/.test(txid)) throw new Error('Dados BR Code inválidos.')
  const pix = campo('00', '01') +
    campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)) +
    campo('52', '0000') + campo('53', '986') +
    campo('54', formatarCentavos(valorCentavos)) +
    campo('58', 'BR') + campo('59', titular) + campo('60', cidade) +
    campo('62', campo('05', txid)) + '6304'
  return pix + crc16(pix)
}
