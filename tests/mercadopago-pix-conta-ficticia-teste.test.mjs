import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPixContaFicticiaTeste, diagnosticarErroPixTeste } from '../supabase/functions/_shared/mercadopago-pix-conta-ficticia-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',nonce='a'.repeat(64),id='9f16c92c-4229-4b09-ae8f-477415f1d2f1',compradorEmail='buyer@testuser.com'
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
const item={vendedor_id:'123',comprador_email:compradorEmail,idempotencia:id,pagamento_id:null,access_token:'APP_USR-ficticio'}
const pagamento={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-conta-ficticia-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}
const pixAtivo=()=>Response.json([{id:'pix',status:'active',payment_type_id:'bank_transfer'}])
const banco=()=>({rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_pagamento_ficticio'?{data:[item],error:null}:{data:true,error:null}})

test('confirma usuário fictício e só então cria controle sem comissão',async()=>{
 const chamadas=[]
 const enviar=async(url,opts)=>{chamadas.push({url,method:opts.method});if(url.endsWith('/payment_methods'))return pixAtivo();if(opts.method==='GET')return Response.json({id:123,site_id:'MLB',tags:['test_user']})
  const body=JSON.parse(opts.body);assert.equal(body.payer.email,compradorEmail);assert.equal('application_fee' in body,false);return Response.json(pagamento)}
 const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:banco(),enviar,compradorEmail})
 assert.equal(r.resultado,'controle_registrado');assert.deepEqual(chamadas.map(x=>x.method),['GET','GET','POST'])
})
test('conta real, não reconhecida ou outro usuário nunca dispara pagamento',async()=>{
 for(const perfil of [{id:123,site_id:'MLB',tags:[]},{id:124,site_id:'MLB',tags:['test_user']},{id:123,site_id:'MLA',tags:['test_user']},{}]){
  let posts=0
  const enviar=async(_url,opts)=>{if(opts.method==='POST')posts++;return Response.json(perfil)}
  const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:banco(),enviar,compradorEmail})
  assert.equal(r.status,403);assert.equal(posts,0)
 }
})

test('erro do provedor expõe apenas metadados seguros, sem repetir POST ou salvar pagamento',async()=>{
 let posts=0,salvamentos=0
 const bd=banco(),rpc=bd.rpc
 bd.rpc=async(n)=>{if(n==='mp_split_teste_salvar_pagamento_ficticio')salvamentos++;return rpc(n)}
 const enviar=async(url,opts)=>{
  if(url.endsWith('/payment_methods'))return pixAtivo()
  if(opts.method==='GET')return Response.json({id:123,site_id:'MLB',tags:['test_user']})
  posts++
  return Response.json({error:'internal_error',message:'APP_USR-privado buyer@testuser.com',cause:[{code:'1234',description:'CPF privado'},{code:'APP_USR-privado'}]},{status:500,headers:{'x-request-id':id}})
 }
 const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:bd,enviar,compradorEmail})
 assert.deepEqual(r,{status:502,resultado:'controle_nao_confirmado',http_provedor:500,erro_provedor:'internal_error',causas_provedor:[1234],request_id:id})
 assert.equal(posts,1);assert.equal(salvamentos,0)
})

test('vendedor sem Pix disponível não dispara cobrança',async()=>{
 let posts=0
 const enviar=async(url,opts)=>{if(opts.method==='POST')posts++;return url.endsWith('/payment_methods')?Response.json([]):Response.json({id:123,site_id:'MLB',tags:['test_user']})}
 const r=await criarPixContaFicticiaTeste(req(),{projeto,banco:banco(),enviar,compradorEmail})
 assert.equal(r.resultado,'pix_indisponivel_para_vendedor');assert.equal(posts,0)
})

test('corpo inválido ou metadados não reconhecidos não vazam no diagnóstico',async()=>{
 for(const resposta of [new Response('segredo',{status:500}),Response.json({error:'APP_USR-privado',cause:[{code:'99999999999'}]},{status:500,headers:{'x-request-id':'APP_USR-privado'}})]) {
  assert.deepEqual(await diagnosticarErroPixTeste(resposta),{http_provedor:500,erro_provedor:'nao_identificado',causas_provedor:[]})
 }
})
