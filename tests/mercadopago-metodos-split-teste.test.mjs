import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consultarMetodosSplitTeste } from '../supabase/functions/_shared/mercadopago-metodos-split-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co', token='a'.repeat(64)
const req=(t=token)=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':t}})

test('consulta Pix usando somente token de teste e oculta dados da credencial',async()=>{
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{access_token:'TEST-ficticio'}],error:null}}
 const enviar=async(url,opts)=>{assert.equal(url,'https://api.mercadopago.com/v1/payment_methods');assert.equal(opts.method,'GET');return Response.json([{id:'pix',status:'active',payment_type_id:'bank_transfer'}])}
 const r=await consultarMetodosSplitTeste(req(),{projeto,banco,enviar})
 assert.deepEqual(r,{status:200,resultado:'consulta_concluida',total_metodos:1,pix_encontrado:true,pix_ativo:true,tipo_pix_esperado:true,app_consulta_ok:false,app_pix_encontrado:false})
 assert.doesNotMatch(JSON.stringify(r),/ficticio/)
})
test('compara disponibilidade da credencial da aplicação sem expô-la',async()=>{
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{access_token:'TEST-vendedor'}],error:null}}
 const enviar=async(_url,opts)=>opts.headers.Authorization==='Bearer credencial-app'?Response.json([{id:'pix'}]):Response.json([])
 const r=await consultarMetodosSplitTeste(req(),{projeto,banco,enviar,tokenApp:'credencial-app'})
 assert.equal(r.pix_encontrado,false);assert.equal(r.app_consulta_ok,true);assert.equal(r.app_pix_encontrado,true)
 assert.doesNotMatch(JSON.stringify(r),/credencial-app|TEST-vendedor/)
})
test('recusa autorizações repetidas e não consulta provedor',async()=>{
 let buscas=0;const banco={rpc:async()=>({data:false,error:null})},enviar=async()=>{buscas++;return Response.json([])}
 assert.equal((await consultarMetodosSplitTeste(req(),{projeto,banco,enviar})).status,401)
 assert.equal(buscas,0)
})
