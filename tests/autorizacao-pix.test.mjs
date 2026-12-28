import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mensagemAutorizacaoPix, podeAutorizarPix } from '../src/lib/autorizacaoPix.ts'

test('exige aceite legal confirmado e autorização da chave', () => {
  for (const legal of [null, false, true]) {
    for (const chave of [false, true]) {
      assert.equal(podeAutorizarPix(legal, chave), legal === true && chave)
    }
  }
})

test('somente confirma a autorização quando a disponibilidade é verificada', () => {
  assert.match(mensagemAutorizacaoPix(true), /Chave principal autorizada/)
  assert.match(mensagemAutorizacaoPix(false), /ainda não está disponível/)
  assert.match(mensagemAutorizacaoPix(null), /não foi possível confirmar/)
  assert.doesNotMatch(mensagemAutorizacaoPix(false), /Chave principal autorizada/)
  assert.doesNotMatch(mensagemAutorizacaoPix(null), /Chave principal autorizada/)
})
