import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPixControleDocTeste } from '../supabase/functions/_shared/mercadopago-pix-controle-doc-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',nonce='a'.repeat(64),id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
const item={vendedor_id:'123',idempotencia:id,pagamento_id:null,access_token:'TEST-ficticio'}
const pagamento={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-controle-doc-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}

test('controle usa dados fictícios da documentação e reserva própria',async()=>{
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_controle_doc'?{data:[item],error:null}:{data:true,error:null}}
 const enviar=async(_url,opts)=>{const body=JSON.parse(opts.body);assert.equal(body.payer.identification.type,'CPF');assert.equal(body.payer.identification.number,'19119119100');assert.equal(body.payer.first_name,'Test');assert.equal('application_fee' in body,false);return Response.json(pagamento)}
 assert.deepEqual(await criarPixControleDocTeste(req(),{projeto,banco,enviar}),{status:200,resultado:'controle_registrado'})
})
test('recusa token de produção e resposta de outro vendedor',async()=>{
 let salvos=0,envios=0
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_controle_doc'?{data:[item],error:null}:(salvos++,{data:true,error:null})}
 const r=await criarPixControleDocTeste(req(),{projeto,banco,enviar:async()=>Response.json({...pagamento,collector_id:987})})
 const outro={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{...item,access_token:'APP_USR-nao-permitido'}],error:null}}
 const negado=await criarPixControleDocTeste(req(),{projeto,banco:outro,enviar:async()=>{envios++;return Response.json(pagamento)}})
 assert.equal(r.status,503);assert.equal(negado.status,503);assert.equal(salvos,0);assert.equal(envios,0)
})
