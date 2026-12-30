// Contrato experimental, sem rede e sem efeitos financeiros. Não habilita checkout.
// Os valores e a comissão devem vir exclusivamente do servidor no fluxo definitivo.
export function criarPagamentoPixSplitTeste(
  valorCentavos: number,
  comissaoPontosBase: number,
  referencia: string,
) {
  if (!Number.isSafeInteger(valorCentavos) || valorCentavos < 500 || valorCentavos > 500000) {
    throw new Error('Valor de teste inválido')
  }
  if (!Number.isInteger(comissaoPontosBase) || comissaoPontosBase < 300 || comissaoPontosBase > 700) {
    throw new Error('Comissão de teste inválida')
  }
  if (!/^celevari-teste-[a-z0-9-]{1,40}$/.test(referencia)) {
    throw new Error('Referência de teste inválida')
  }
  // Arredondamento para centavos, metade para cima; não usa ponto flutuante no cálculo.
  const comissaoCentavos = Math.floor((valorCentavos * comissaoPontosBase + 5000) / 10000)
  return {
    transaction_amount: valorCentavos / 100,
    application_fee: comissaoCentavos / 100,
    payment_method_id: 'pix',
    external_reference: referencia,
    description: 'Contribuição de teste Celevari',
    payer: { email: 'test_payer@example.com' },
  }
}

// Compara somente com dados previamente mantidos pelo servidor. Uma resposta
// incompatível jamais deve ser usada para confirmar uma contribuição.
export function classificarPagamentoPixSplitTeste(
  resposta: unknown,
  esperado: { id: string; recebedorId: string; referencia: string; valorCentavos: number; comissaoCentavos: number },
) {
  if (!resposta || typeof resposta !== 'object') throw new Error('Pagamento incompatível')
  const p = resposta as Record<string, unknown>
  const identificador = (v: unknown) => typeof v === 'string' && /^[0-9]{1,15}$/.test(v)
    ? v : typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? String(v) : ''
  if (!/^[0-9]{1,15}$/.test(esperado.id) || !/^[0-9]{1,15}$/.test(esperado.recebedorId) ||
      !/^celevari-teste-[a-z0-9-]{1,40}$/.test(esperado.referencia) ||
      !Number.isSafeInteger(esperado.valorCentavos) || esperado.valorCentavos < 500 || esperado.valorCentavos > 500000 ||
      !Number.isSafeInteger(esperado.comissaoCentavos) || esperado.comissaoCentavos < 1 || esperado.comissaoCentavos >= esperado.valorCentavos ||
      identificador(p.id) !== esperado.id || identificador(p.collector_id) !== esperado.recebedorId ||
      p.live_mode !== false || p.external_reference !== esperado.referencia || p.currency_id !== 'BRL' ||
      p.payment_method_id !== 'pix' || p.transaction_amount !== esperado.valorCentavos / 100 ||
      p.application_fee !== esperado.comissaoCentavos / 100) {
    throw new Error('Pagamento incompatível')
  }
  // Não confirma saldo nem comprova liquidação do split.
  if (p.status === 'approved' && p.status_detail === 'accredited') return 'aprovado_para_conciliacao'
  if (p.status === 'pending') return 'pendente'
  return 'outro'
}
