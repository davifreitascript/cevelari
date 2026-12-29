import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPagamentoPixSplitTeste } from '../supabase/functions/_shared/mercadopago-payments-split-teste.ts'

test('monta payload Pix fictício com valor e comissão de 5%', () => {
  const p = criarPagamentoPixSplitTeste(5000, 500, 'celevari-teste-1')
  assert.equal(p.transaction_amount, 50)
  assert.equal(p.application_fee, 2.5)
  assert.equal(p.payment_method_id, 'pix')
  assert.equal(p.external_reference, 'celevari-teste-1')
  assert.equal(p.payer.email, 'test_payer@example.com')
})

test('calcula a comissão em centavos, inclusive metade arredondada', () => {
  assert.equal(criarPagamentoPixSplitTeste(5010, 500, 'celevari-teste-2').application_fee, 2.51)
  assert.equal(criarPagamentoPixSplitTeste(500000, 700, 'celevari-teste-2').application_fee, 350)
  assert.equal(criarPagamentoPixSplitTeste(500, 300, 'celevari-teste-2').application_fee, 0.15)
})

test('rejeita limites, dados inválidos e referências de fora do laboratório', () => {
  for (const valor of [0, 499, 500001, 500.5, NaN, Infinity]) {
    assert.throws(() => criarPagamentoPixSplitTeste(valor, 500, 'celevari-teste-1'))
  }
  for (const taxa of [299, 701, 500.5, NaN]) {
    assert.throws(() => criarPagamentoPixSplitTeste(5000, taxa, 'celevari-teste-1'))
  }
  for (const ref of ['', 'contribuicao-real', 'celevari-teste-ç']) {
    assert.throws(() => criarPagamentoPixSplitTeste(5000, 500, ref))
  }
})
