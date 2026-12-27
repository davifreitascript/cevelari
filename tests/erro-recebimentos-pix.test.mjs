import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mensagemErroRecebimentosPix} from '../src/lib/erroRecebimentosPix.ts'
test('indisponibilidade orienta a conferir a chave e configuração', () => {
  const msg = mensagemErroRecebimentosPix({message:'PIX_INDISPONIVEL'}, true)
  assert.match(msg, /confira a chave e as configurações/)
  assert.doesNotMatch(msg, /deve ser aleatória/)
})
test('outros erros e ambientes preservam as mensagens anteriores', () => {
  assert.equal(mensagemErroRecebimentosPix({message:'PIX_INDISPONIVEL'}), 'Operação indisponível.')
  assert.match(mensagemErroRecebimentosPix({message:'PIX_MFA_OBRIGATORIO'}, true), /autenticação/)
  assert.match(mensagemErroRecebimentosPix(new Error('desconhecido')), /Atualize a lista/)
})
