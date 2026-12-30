import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPagamentoSplitTeste } from '../supabase/functions/_shared/mercadopago-payments-criar-split-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co', segredo='a'.repeat(32)
const id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
const item={vendedor_id:'123',idempotencia:id,pagamento_id:null,access_token:'TEST-ficticio'}
const req=(auth='Bearer '+segredo)=>new Request('https://teste.invalid',{method:'POST',headers:{authorization:auth}})
const resposta={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-split-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}

test('usa reserva e token de teste, sem afirmar que o split foi liquidado',async()=>{
  const chamadas=[]
  const banco={rpc:async(nome,args)=>{chamadas.push(nome);if(nome==='mp_split_teste_reservar_pagamento')return {data:[item],error:null};assert.equal(args.p_idempotencia,id);assert.equal(args.p_pagamento_id,'456');return {data:true,error:null}}}
  const enviar=async(url,opts)=>{assert.equal(url,'https://api.mercadopago.com/v1/payments');assert.equal(opts.headers['X-Idempotency-Key'],id)
    const body=JSON.parse(opts.body);assert.equal(body.transaction_amount,50);assert.equal(body.application_fee,2.5);return Response.json(resposta)}
  assert.deepEqual(await criarPagamentoSplitTeste(req(),{projeto,segredo,banco,enviar}),{status:200,resultado:'pagamento_registrado_split_pendente_validacao'})
  assert.deepEqual(chamadas,['mp_split_teste_reservar_pagamento','mp_split_teste_salvar_pagamento'])
})

test('bloqueia credencial inválida antes de consultar o banco',async()=>{
  let consultas=0;const banco={rpc:async()=>{consultas++;return {data:[],error:null}}}
  assert.equal((await criarPagamentoSplitTeste(req('Bearer errado'),{projeto,segredo,banco,enviar:fetch})).status,401)
  assert.equal(consultas,0)
})

test('não aceita retorno de produção, outro vendedor ou cobrança divergente',async()=>{
  let salvos=0
  const banco={rpc:async(nome)=>nome==='mp_split_teste_reservar_pagamento'?{data:[item],error:null}:(salvos++,{data:true,error:null})}
  for(const mod of [{live_mode:true},{collector_id:124},{transaction_amount:49},{external_reference:'outra'}]){
    const r=await criarPagamentoSplitTeste(req(),{projeto,segredo,banco,enviar:async()=>Response.json({...resposta,...mod})})
    assert.equal(r.status,503)
  }
  assert.equal(salvos,0)
})

test('se já existe pagamento, não envia novamente ao provedor',async()=>{
  let enviou=0
  const banco={rpc:async()=>({data:[{...item,pagamento_id:'456'}],error:null})}
  const r=await criarPagamentoSplitTeste(req(),{projeto,segredo,banco,enviar:async()=>{enviou++;return Response.json({})}})
  assert.equal(r.resultado,'pagamento_ja_registrado');assert.equal(enviou,0)
})

test('diagnostica erro do provedor sem divulgar conteúdo arbitrário',async()=>{
  const eventos=[]
  const banco={rpc:async()=>({data:[item],error:null})}
  const r=await criarPagamentoSplitTeste(req(),{projeto,segredo,banco,
    enviar:async()=>Response.json({error:'internal_error',message:'dado-sensivel'}, {status:500}),diagnosticar:(x)=>eventos.push(x)})
  assert.equal(r.status,503)
  assert.deepEqual(eventos,['provedor_http_500','provedor_codigo_internal_error'])
  assert.doesNotMatch(JSON.stringify(eventos),/dado-sensivel/)
})
