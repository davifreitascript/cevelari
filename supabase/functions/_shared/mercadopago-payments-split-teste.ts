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
