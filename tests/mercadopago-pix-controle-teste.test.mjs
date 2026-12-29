import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarPixControleTeste } from '../supabase/functions/_shared/mercadopago-pix-controle-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',nonce='a'.repeat(64),id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':nonce}})
const item={vendedor_id:'123',idempotencia:id,pagamento_id:null,access_token:'TEST-ficticio'}
const pagamento={id:456,collector_id:123,live_mode:false,external_reference:'celevari-teste-controle-1',currency_id:'BRL',transaction_amount:50,payment_method_id:'pix'}

test('controle de teste usa reserva distinta e omite comissão',async()=>{
  const chamadas=[]
  const banco={rpc:async(n,args)=>{chamadas.push(n);if(n==='mp_split_teste_consumir_diagnostico')return {data:true,error:null};if(n==='mp_split_teste_reservar_controle')return {data:[item],error:null};assert.equal(args.p_idempotencia,id);return {data:true,error:null}}}
  const enviar=async(url,opts)=>{assert.equal(url,'https://api.mercadopago.com/v1/payments');assert.equal(opts.headers['X-Idempotency-Key'],id)
    const body=JSON.parse(opts.body);assert.equal(body.transaction_amount,50);assert.equal(body.payment_method_id,'pix');assert.equal('application_fee' in body,false);return Response.json(pagamento)}
  assert.deepEqual(await criarPixControleTeste(req(),{projeto,banco,enviar}),{status:200,resultado:'controle_registrado'})
  assert.deepEqual(chamadas,['mp_split_teste_consumir_diagnostico','mp_split_teste_reservar_controle','mp_split_teste_salvar_controle'])
})

test('não cria nem salva sem autorização ou com resposta de produção',async()=>{
  let pedidos=0,salvos=0
  const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:false,error:null}:{data:[item],error:null}}
  assert.equal((await criarPixControleTeste(req(),{projeto,banco,enviar:async()=>{pedidos++;return Response.json({})}})).status,401)
  const autorizado={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:n==='mp_split_teste_reservar_controle'?{data:[item],error:null}:(salvos++,{data:true,error:null})}
  assert.equal((await criarPixControleTeste(req(),{projeto,banco:autorizado,enviar:async()=>Response.json({...pagamento,live_mode:true})})).status,503)
  assert.equal(pedidos,0);assert.equal(salvos,0)
})
