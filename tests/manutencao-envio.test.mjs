import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarEmails, enviarLote } from '../supabase/functions/notificar-formandos/mensagem.ts'
const emails = criarEmails([{id:'qa',nome:'Teste',email:'teste@example.invalid'}], 'Manutenção', 'Aviso de teste')
test('provedor aceita o aviso e retorna identificador', async () => {
  const r = await enviarLote('chave', 'identificador', emails, async (_url, options) => {
    assert.equal(options.headers['Idempotency-Key'], 'formandos/identificador')
    return new Response(JSON.stringify({data:[{id:'email-teste'}]}), {status:200})
  })
  assert.deepEqual(r, {estado:'aceito',ids:['email-teste']})
})
test('rejeição definitiva é registrada', async () => {
  const r = await enviarLote('chave', 'id', emails, async () => new Response('', {status:400}))
  assert.equal(r.estado,'rejeitado')
})
test('erro de rede e resposta incompleta permanecem indeterminados', async () => {
  assert.equal((await enviarLote('chave','id',emails,async()=>{throw new Error('offline')})).estado,'indeterminado')
  assert.equal((await enviarLote('chave','id',emails,async()=>Response.json({data:[]}))).estado,'indeterminado')
})
