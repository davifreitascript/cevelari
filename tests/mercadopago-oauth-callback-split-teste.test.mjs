import { test } from 'node:test'
import assert from 'node:assert/strict'
import { processarCallbackSplitTeste } from '../supabase/functions/_shared/mercadopago-oauth-callback-split-teste.ts'

const estado = 'x'.repeat(43), verifier = 'y'.repeat(43)
const projeto = 'https://lutsejvjiinjvzgrjtrw.supabase.co'
const req = (extra = '') => new Request(`${projeto}/?state=${estado}&code=code-teste${extra}`)
const token = {live_mode:false,user_id:123,access_token:'TEST-ficticio',refresh_token:'refresh-ficticio',expires_in:3600}

test('consome a tentativa antes da troca e usa apenas credenciais de teste', async () => {
  const chamadas=[]
  const dep={projeto,clientId:'12345',clientSecret:'segredo-ficticio',agora:()=>0,
    consumir:async(s)=>{chamadas.push('consumir');assert.equal(s,estado);return {verificador:verifier,vendedor_id:'123'}},
    enviar:async(url,opts)=>{chamadas.push('trocar');assert.equal(url,'https://api.mercadopago.com/oauth/token')
      const corpo=JSON.parse(opts.body);assert.equal(corpo.test_token,'true');assert.equal(corpo.code_verifier,verifier);return Response.json(token)},
    salvar:async(id,access,refresh)=>{chamadas.push('salvar');assert.equal(id,'123');assert.equal(access,token.access_token);assert.equal(refresh,token.refresh_token);return true}}
  assert.equal(await processarCallbackSplitTeste(req(),dep),200)
  assert.deepEqual(chamadas,['consumir','trocar','salvar'])
})

test('recusa estado inválido, duplicado, ausente ou consumido', async () => {
  let chamadas=0
  const dep={projeto,clientId:'12345',clientSecret:'ficticio',agora:()=>0,consumir:async()=>null,
    enviar:async()=>{chamadas++;return Response.json(token)},salvar:async()=>true}
  assert.equal(await processarCallbackSplitTeste(req('&state=outro'),dep),400)
  assert.equal(await processarCallbackSplitTeste(req('&code=outro'),dep),400)
  assert.equal(await processarCallbackSplitTeste(req(),dep),400)
  assert.equal(chamadas,0)
  assert.equal(await processarCallbackSplitTeste(req(),{...dep,projeto:'https://producao.invalid'}),503)
})

test('não grava token de produção ou de outro vendedor', async () => {
  let salvos=0
  const dep={projeto,clientId:'12345',clientSecret:'ficticio',agora:()=>0,
    consumir:async()=>({verificador:verifier,vendedor_id:'123'}),salvar:async()=>{salvos++;return true},
    enviar:async()=>Response.json({...token,live_mode:true})}
  assert.equal(await processarCallbackSplitTeste(req(),dep),503)
  assert.equal(await processarCallbackSplitTeste(req(),{...dep,enviar:async()=>Response.json({...token,user_id:124})}),503)
  assert.equal(await processarCallbackSplitTeste(req(),{...dep,enviar:async()=>Response.json({...token,access_token:'APP_USR-ficticio'})}),503)
  assert.equal(salvos,0)
})

test('aceita token OAuth TEST quando o provedor omite live_mode', async () => {
  let salvos=0
  const semFlag = {...token}
  delete semFlag.live_mode
  const dep={projeto,clientId:'12345',clientSecret:'ficticio',agora:()=>0,
    consumir:async()=>({verificador:verifier,vendedor_id:'123'}),salvar:async()=>{salvos++;return true},
    enviar:async()=>Response.json(semFlag)}
  assert.equal(await processarCallbackSplitTeste(req(),dep),200)
  assert.equal(salvos,1)
})

test('diagnóstico registra somente a categoria da falha, sem dados do token', async () => {
  const eventos=[]
  const dep={projeto,clientId:'12345',clientSecret:'segredo-ficticio',agora:()=>0,
    consumir:async()=>({verificador:verifier,vendedor_id:'123'}),salvar:async()=>true,
    enviar:async()=>Response.json({...token,live_mode:true}),diagnosticar:(etapa)=>eventos.push(etapa)}
  assert.equal(await processarCallbackSplitTeste(req(),dep),503)
  assert.deepEqual(eventos,['ambiente_flag_producao','token_prefixo_teste','vendedor_corresponde'])
  assert.doesNotMatch(JSON.stringify(eventos), /ficticio|code-teste/)
})
