import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codigoCompletoColado } from '../src/lib/codigoVerificacao.ts'

test('colagem preserva zero inicial e aceita espaços, quebras e hífens', () => {
  for (const texto of ['012345', '012 345', '012-345', ' 012\n345 ', '012\u00a0345']) {
    assert.equal(codigoCompletoColado(texto), '012345')
  }
})

test('colagem rejeita códigos incompletos, longos ou misturados com outros dados', () => {
  for (const texto of ['', '12345', '1234567', '123456 654321', 'Código: 123456', 'abc123456', '123.456']) {
    assert.equal(codigoCompletoColado(texto), null)
  }
})
