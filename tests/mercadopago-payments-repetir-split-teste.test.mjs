import { test } from 'node:test'
import assert from 'node:assert/strict'
import { repetirPagamentoSplitTeste } from '../supabase/functions/_shared/mercadopago-payments-repetir-split-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',segredo='s'.repeat(32),nonce='a'.repeat(64)
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
test('sem autorização de uso único não tenta criar pagamento',async()=>{
 let chamadas=0
 const banco={rpc:async()=>{chamadas++;return {data:false,error:null}}}
 const r=await repetirPagamentoSplitTeste(req(),{projeto,segredo,banco,enviar:fetch})
 assert.equal(r.status,401);assert.equal(chamadas,1)
})
test('usa a mesma reserva e chave idempotente após autorização',async()=>{
 const id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
 const item={vendedor_id:'123',idempotencia:id,pagamento_id:null,access_token:'TEST-ficticio'}
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_pagamento'?{data:[item],error:null}:{data:true,error:null}}
 const enviar=async(_url,opts)=>{assert.equal(opts.headers['X-Idempotency-Key'],id);return Response.json({id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-split-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'})}
 const r=await repetirPagamentoSplitTeste(req(),{projeto,segredo,banco,enviar})
 assert.equal(r.resultado,'pagamento_registrado_split_pendente_validacao')
})
