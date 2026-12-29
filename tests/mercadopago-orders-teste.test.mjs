import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarOrderPixTeste, statusOrderPixTeste } from '../supabase/functions/_shared/mercadopago-orders-teste.ts'

test('order de teste usa somente valores fictícios e mantém valores consistentes', () => {
  const order = criarOrderPixTeste('teste_123')
  assert.equal(order.external_reference, 'teste_123')
  assert.equal(order.total_amount, order.transactions.payments[0].amount)
  assert.equal(order.payer.first_name, 'APRO')
  assert.equal(order.transactions.payments[0].payment_method.id, 'pix')
  assert.throws(() => criarOrderPixTeste(''))
  assert.throws(() => criarOrderPixTeste('invalida espaço'))
  assert.throws(() => criarOrderPixTeste('a'.repeat(65)))
})

test('somente o status acreditado é considerado aprovado', () => {
  assert.equal(statusOrderPixTeste({status:'processed',status_detail:'accredited'}), 'aprovado')
  assert.equal(statusOrderPixTeste({status:'action_required',status_detail:'waiting_transfer'}), 'pendente')
  assert.equal(statusOrderPixTeste({status:'processed'}), 'outro')
  assert.equal(statusOrderPixTeste({status:'refunded',status_detail:'accredited'}), 'outro')
})
