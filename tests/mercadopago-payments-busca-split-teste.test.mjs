import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buscarPagamentoSplitTeste } from '../supabase/functions/_shared/mercadopago-payments-busca-split-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',token='a'.repeat(64)
const req=(t=token)=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':t}})
const item={access_token:'TEST-ficticio',vendedor_id:'123'}

test('exige autorização de uso único antes de buscar e não expõe token',async()=>{
  const chamadas=[]
  const banco={rpc:async(nome)=>{chamadas.push(nome);return nome==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[item],error:null}}}
  const enviar=async(url,opts)=>{assert.equal(opts.method,'GET');assert.equal(url.searchParams.get('external_reference'),'celevari-teste-split-1');return Response.json({paging:{total:0},results:[]})}
  const r=await buscarPagamentoSplitTeste(req(),{projeto,banco,enviar})
  assert.deepEqual(r,{status:200,resultado:'nenhum_encontrado_na_busca',total:0})
  assert.deepEqual(chamadas,['mp_split_teste_consumir_diagnostico','mp_split_teste_reservar_pagamento'])
  assert.doesNotMatch(JSON.stringify(r),/ficticio/)
})

test('recusa requisição sem autorização ou com token já consumido',async()=>{
  let buscas=0
  const banco={rpc:async()=>({data:false,error:null})}
  const enviar=async()=>{buscas++;return Response.json({})}
  assert.equal((await buscarPagamentoSplitTeste(req('invalido'),{projeto,banco,enviar})).status,401)
  assert.equal((await buscarPagamentoSplitTeste(req(),{projeto,banco,enviar})).status,401)
  assert.equal(buscas,0)
})

test('conta apenas registros de teste compatíveis',async()=>{
  const banco={rpc:async(nome)=>nome==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[item],error:null}}
  const payment={external_reference:'celevari-teste-split-1',collector_id:123,live_mode:false,transaction_amount:50,payment_method_id:'pix'}
  const enviar=async()=>Response.json({paging:{total:2},results:[payment,{...payment,live_mode:true}]})
  assert.deepEqual(await buscarPagamentoSplitTeste(req(),{projeto,banco,enviar}),{status:200,resultado:'resultados_encontrados',total:2,conferidos:1})
})
