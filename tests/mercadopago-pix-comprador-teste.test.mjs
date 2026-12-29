import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPixCompradorTeste } from '../supabase/functions/_shared/mercadopago-pix-comprador-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',nonce='a'.repeat(64),id='9f16c92c-4229-4b09-ae8f-477415f1d2f1',compradorEmail='buyer@testuser.com'
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
const item={vendedor_id:'123',comprador_email:compradorEmail,idempotencia:id,pagamento_id:null,access_token:'TEST-ficticio'}
const pagamento={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-comprador-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}

test('usa a conta fictícia vinculada à reserva e não envia comissão',async()=>{
 const banco={rpc:async(n,args)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_comprador'?(assert.equal(args.p_email,compradorEmail),{data:[item],error:null}):{data:true,error:null}}
 const enviar=async(_url,opts)=>{const body=JSON.parse(opts.body);assert.equal(body.payer.email,compradorEmail);assert.equal(body.payer.identification.type,'CPF');assert.equal(body.payer.identification.number,'19119119100');assert.equal('application_fee' in body,false);return Response.json(pagamento)}
 assert.deepEqual(await criarPixCompradorTeste(req(),{projeto,banco,enviar,compradorEmail}),{status:200,resultado:'controle_registrado'})
})
test('recusa e-mail externo, alteração de comprador e credencial incompatível',async()=>{
 let envios=0
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{...item,comprador_email:'outro@testuser.com'}],error:null}}
 const enviar=async()=>{envios++;return Response.json(pagamento)}
 assert.equal((await criarPixCompradorTeste(req(),{projeto,banco,enviar,compradorEmail:'pessoa@example.com'})).status,503)
 assert.equal((await criarPixCompradorTeste(req(),{projeto,banco,enviar,compradorEmail})).status,503)
 const outro={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{...item,access_token:'APP_USR-nao-permitido'}],error:null}}
 assert.equal((await criarPixCompradorTeste(req(),{projeto,banco:outro,enviar,compradorEmail})).status,503)
 assert.equal(envios,0)
})
