import assert from 'node:assert/strict'
import { test } from 'node:test'
import { segundosRestantes, formatarContagem, paraDataLocal, validarPrevisao } from '../src/lib/manutencao.ts'

const fim = '2026-12-21T15:00:00.000Z'
const instante = Date.parse(fim)

test('calcula a diferença absoluta e arredonda para cima', () => {
  assert.equal(segundosRestantes(fim, instante - 1001), 2)
  assert.equal(segundosRestantes(fim, instante - 1000), 1)
})
test('não mostra tempo negativo nem NaN', () => {
  assert.equal(segundosRestantes(fim, instante), 0)
  assert.equal(segundosRestantes(fim, instante + 100000), 0)
  assert.equal(segundosRestantes(null, instante), 0)
  assert.equal(segundosRestantes('inválido', instante), 0)
})
test('formata apenas horas e minutos, incluindo dias quando necessário', () => {
  assert.equal(formatarContagem(0), '00:00')
  assert.equal(formatarContagem(1), '00:01')
  assert.equal(formatarContagem(59), '00:01')
  assert.equal(formatarContagem(60), '00:01')
  assert.equal(formatarContagem(61), '00:02')
  assert.equal(formatarContagem(3660), '01:01')
  assert.equal(formatarContagem(3661), '01:02')
  assert.equal(formatarContagem(86341), '1d 00:00')
  assert.equal(formatarContagem(90060), '1d 01:01')
  assert.equal(formatarContagem(-1), '00:00')
  assert.equal(formatarContagem(NaN), '00:00')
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
