import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validarHorario, criarEmails, enviarLote } from '../supabase/functions/notificar-formandos/mensagem.ts'
import { verificarAssinatura } from '../supabase/functions/resend-entregas-formandos/assinatura.ts'

test('agendamento aceita 2 minutos a 30 dias e rejeita datas locais ou vencidas',()=>{
  const now=Date.parse('2026-12-21T12:00:00.000Z')
  for(const delta of [120000,86400000,30*86400000])assert.ok(validarHorario(new Date(now+delta).toISOString(),now))
  for(const invalid of [new Date(now+119999).toISOString(),new Date(now+30*86400000+1).toISOString(),'2026-12-21T09:00','inválido',null])assert.equal(validarHorario(invalid,now),null)
})
test('lote simulado preserva idempotência e não repete falha ambígua',async()=>{
  const emails=criarEmails([{id:'test',nome:'Teste',email:'teste@example.com'}],'Assunto','Mensagem')
  let chamadas=0
  const resultado=await enviarLote('fake','id',emails,async(url,opts)=>{
    chamadas++
    assert.equal(url,'https://api.resend.com/emails/batch')
    assert.equal(opts.headers['Idempotency-Key'],'formandos/id')
    return Response.json({data:[{id:'provider1'}]})
  })
  assert.deepEqual(resultado,{estado:'aceito',ids:['provider1']})
  assert.equal(chamadas,1)
  assert.equal((await enviarLote('fake','id',emails,async()=>{throw new Error('timeout')})).estado,'indeterminado')
  assert.equal((await enviarLote('fake','id',emails,async()=>new Response('',{status:429}))).estado,'rejeitado')
  assert.equal((await enviarLote('fake','id',emails,async()=>Response.json({data:[]}))).estado,'indeterminado')
})
test('webhook verifica HMAC, rejeita adulteração, segredo incorreto e timestamp antigo',async()=>{
  const key=new Uint8Array(32).fill(5), secret='whsec_'+Buffer.from(key).toString('base64')
  const agora=Date.parse('2026-12-21T12:00:00Z'), ts=String(agora/1000), id='msg_test', body='{"type":"email.delivered"}'
  const cryptoKey=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  const sig=Buffer.from(await crypto.subtle.sign('HMAC',cryptoKey,new TextEncoder().encode(id+'.'+ts+'.'+body))).toString('base64')
  const headers=new Headers({'svix-id':id,'svix-timestamp':ts,'svix-signature':'v1,'+sig})
  assert.equal(await verificarAssinatura(body,headers,secret,agora),true)
  assert.equal(await verificarAssinatura(body+' ',headers,secret,agora),false)
  assert.equal(await verificarAssinatura(body,headers,'whsec_'+Buffer.from(new Uint8Array(32).fill(6)).toString('base64'),agora),false)
  assert.equal(await verificarAssinatura(body,headers,secret,agora+301000),false)
  assert.equal(await verificarAssinatura(body,new Headers(),secret,agora),false)
})
