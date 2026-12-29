import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPixContaFicticiaTeste } from '../supabase/functions/_shared/mercadopago-pix-conta-ficticia-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',nonce='a'.repeat(64),id='9f16c92c-4229-4b09-ae8f-477415f1d2f1',compradorEmail='buyer@testuser.com'
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
const item={vendedor_id:'123',comprador_email:compradorEmail,idempotencia:id,pagamento_id:null,access_token:'APP_USR-ficticio'}
const pagamento={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-conta-ficticia-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}
const banco=()=>({rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_pagamento_ficticio'?{data:[item],error:null}:{data:true,error:null}})

test('confirma usuário fictício e só então cria controle sem comissão',async()=>{
 const chamadas=[]
 const enviar=async(url,opts)=>{chamadas.push({url,method:opts.method});if(opts.method==='GET')return Response.json({id:123,site_id:'MLB',tags:['test_user']})
  const body=JSON.parse(opts.body);assert.equal(body.payer.email,compradorEmail);assert.equal('application_fee' in body,false);return Response.json(pagamento)}
 const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:banco(),enviar,compradorEmail})
 assert.equal(r.resultado,'controle_registrado');assert.deepEqual(chamadas.map(x=>x.method),['GET','POST'])
})
test('conta real, não reconhecida ou outro usuário nunca dispara pagamento',async()=>{
 for(const perfil of [{id:123,site_id:'MLB',tags:[]},{id:124,site_id:'MLB',tags:['test_user']},{id:123,site_id:'MLA',tags:['test_user']},{}]){
  let posts=0
  const enviar=async(_url,opts)=>{if(opts.method==='POST')posts++;return Response.json(perfil)}
  const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:banco(),enviar,compradorEmail})
  assert.equal(r.status,403);assert.equal(posts,0)
 }
})
