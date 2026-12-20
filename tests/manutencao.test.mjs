import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatarPrevisaoFim, paraDataLocal, validarPrevisao } from '../src/lib/manutencao.ts'

const fim = '2026-12-21T15:00:00.000Z'
const instante = Date.parse(fim)

test('exibe somente o horário de término para o mesmo dia em Brasília', () => {
  assert.equal(formatarPrevisaoFim(fim, instante - 1000), '12:00')
  assert.equal(formatarPrevisaoFim('2026-12-21T18:30:00Z', instante), '15:30')
})
test('inclui a data quando o término é em outro dia em Brasília', () => {
  assert.equal(formatarPrevisaoFim(fim, Date.parse('2026-12-20T23:00:00Z')), '21/12/2026 às 12:00')
  assert.equal(formatarPrevisaoFim('2026-12-21T03:00:00Z', Date.parse('2026-12-21T02:59:59Z')), '21/12/2026 às 00:00')
  assert.equal(formatarPrevisaoFim('2027-01-01T03:15:00Z', Date.parse('2027-01-01T02:59:00Z')), '01/01/2027 às 00:15')
})
test('mantém a indicação de prazo vencido precisa, sem contagem regressiva', () => {
  assert.equal(formatarPrevisaoFim(fim, instante), null)
  assert.equal(formatarPrevisaoFim(fim, instante + 100000), null)
  assert.equal(formatarPrevisaoFim(null, instante), null)
  assert.equal(formatarPrevisaoFim('inválido', instante), null)
  assert.equal(formatarPrevisaoFim(fim, NaN), null)
})
test('converte a previsão para o fuso local e volta ao instante original', () => {
  const local = paraDataLocal(fim)
  assert.equal(validarPrevisao(local, instante - 1), fim)
  assert.equal(paraDataLocal(null), '')
  assert.equal(paraDataLocal('inválido'), '')
})
test('rejeita previsão vazia, inválida ou vencida', () => {
  assert.equal(validarPrevisao('', instante), null)
  assert.equal(validarPrevisao('inválido', instante), null)
  assert.equal(validarPrevisao(paraDataLocal(fim), instante), null)
})
