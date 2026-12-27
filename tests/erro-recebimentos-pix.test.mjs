import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mensagemErroRecebimentosPix} from '../src/lib/erroRecebimentosPix.ts'
test('indisponibilidade ao autorizar em produção orienta sobre chave aleatória', () => {
  const msg = mensagemErroRecebimentosPix({message:'PIX_INDISPONIVEL'}, true)
  assert.match(msg, /chave principal deve ser aleatória/)
  assert.match(msg, /Se já for/)
})
test('outros erros e ambientes preservam as mensagens anteriores', () => {
  assert.equal(mensagemErroRecebimentosPix({message:'PIX_INDISPONIVEL'}), 'Operação indisponível.')
  assert.match(mensagemErroRecebimentosPix({message:'PIX_MFA_OBRIGATORIO'}, true), /autenticação/)
  assert.match(mensagemErroRecebimentosPix(new Error('desconhecido')), /Atualize a lista/)
})
