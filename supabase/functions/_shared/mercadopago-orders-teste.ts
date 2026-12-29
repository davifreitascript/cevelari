// Dados exclusivamente fictícios para validar o contrato da API Orders.
// Não utiliza credenciais, não realiza requisições e não cria pagamentos.
export function criarOrderPixTeste(referencia: string) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(referencia)) throw new Error('Referência inválida')
  return {
    type: 'online',
    external_reference: referencia,
    total_amount: '50.00',
    payer: { email: 'test_payer@example.com', first_name: 'APRO' },
    transactions: { payments: [{ amount: '50.00', payment_method: { id: 'pix', type: 'bank_transfer' } }] },
  }
}

export function statusOrderPixTeste(order: { status?: string; status_detail?: string }): 'pendente' | 'aprovado' | 'outro' {
  if (order.status === 'processed' && order.status_detail === 'accredited') return 'aprovado'
  if (order.status === 'action_required' && order.status_detail === 'waiting_transfer') return 'pendente'
  return 'outro'
}
