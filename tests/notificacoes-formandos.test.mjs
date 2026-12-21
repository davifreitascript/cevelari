import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validarEnvio, criarEmails } from '../supabase/functions/notificar-formandos/mensagem.ts'

const id = n => '123e4567-e12b-12d1-a456-' + String(n).padStart(12,'0')
const valido = { id: id(1), assunto: ' Aviso ', mensagem: 'Olá!\nTeste', ids: [id(2)] }

test('valida dados e limita destinatários e caracteres', () => {
  assert.equal(validarEnvio(valido).assunto, 'Aviso')
  for (const alteracao of [{ids: []},{ids: [id(2), id(2).toUpperCase()]},{ids: Array.from({length:21}, (_,i)=>id(i+2))},{ids:['não é UUID']},{assunto:'a\nb'},{mensagem:'a\u0000b'},{assunto:'a'.repeat(121)},{mensagem:'a'.repeat(3001)},{mensagem:' '}]) {
    assert.equal(validarEnvio({...valido,...alteracao}), null)
  }
  assert.ok(validarEnvio({...valido, ids: Array.from({length:20},(_,i)=>id(i+2))}))
})

test('e-mails individuais, remetente fixo e HTML protegido', () => {
  const emails = criarEmails([{id:id(1),nome:'A',email:'A@example.com'},{id:id(2),nome:'B',email:'b@example.com'}], '<teste>', '<script>alert(1)</script>\nOlá')
  assert.deepEqual(emails.map(x=>x.to),[['a@example.com'],['b@example.com']])
  for (const email of emails) {
    assert.equal(email.from,'Celevari <notificacoes@celevari.com.br>')
    assert.equal(email.reply_to,'suporte@celevari.com.br')
    assert.ok(email.html.includes('https://celevari.com.br/monograma-claro.png'))
    assert.ok(email.html.includes('&lt;script&gt;'))
    assert.ok(!email.html.includes('<script>'))
    assert.ok(email.text.includes('Olá'))
  }
})

test('recusa endereços duplicados, múltiplos ou inválidos', () => {
  assert.throws(()=>criarEmails([{id:id(1),nome:'A',email:'A@example.com'},{id:id(2),nome:'B',email:' a@example.com '}],'s','m'))
  for(const email of ['a@example.com,b@example.com','a@example.com\nb@example.com','inválido']) assert.throws(()=>criarEmails([{id:id(1),nome:'A',email}],'s','m'))
})
