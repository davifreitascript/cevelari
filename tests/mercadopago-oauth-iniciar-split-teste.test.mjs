import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iniciarOauthSplitTeste } from '../supabase/functions/_shared/mercadopago-oauth-iniciar-split-teste.ts'

test('somente inicia após autenticação e persistência da tentativa', async () => {
  let gravacoes=0
  const segredo='a'.repeat(32)
  const dep={projeto:'https://lutsejvjiinjvzgrjtrw.supabase.co',clientId:'12345',segredo,
    guardar:async(s,v,id)=>{gravacoes++;assert.equal(s.length,43);assert.equal(v.length,43);assert.equal(id,'123');return true}}
  const req=(auth)=>new Request('https://teste.invalid',{method:'POST',headers:{authorization:auth},body:JSON.stringify({vendedor_id:'123'})})
  assert.equal((await iniciarOauthSplitTeste(req('Bearer errado'),dep)).status,401)
  assert.equal(gravacoes,0)
  const resposta=await iniciarOauthSplitTeste(req('Bearer '+segredo),dep)
  assert.equal(resposta.status,200)
  assert.equal(new URL(resposta.url).hostname,'auth.mercadopago.com.br')
  assert.equal(gravacoes,1)
  assert.equal((await iniciarOauthSplitTeste(req('Bearer '+segredo),{...dep,guardar:async()=>false})).status,503)
})
