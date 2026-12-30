import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verificarVendedorTeste } from '../supabase/functions/_shared/mercadopago-verificar-vendedor-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',token='a'.repeat(64)
const req=()=>new Request('https://teste.invalid',{method:'POST',headers:{'x-diagnostico-teste':token}})
test('consulta identidade sem expor dados pessoais',async()=>{
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_diagnostico'?{data:true,error:null}:{data:[{vendedor_id:'123',access_token:'TEST-ficticio'}],error:null}}
 const enviar=async(url,opts)=>{assert.equal(url,'https://api.mercadolibre.com/users/me');assert.equal(opts.method,'GET');return Response.json({id:123,tags:['test_user'],site_id:'MLB',email:'privado@example.com'})}
 const r=await verificarVendedorTeste(req(),{projeto,banco,enviar})
 assert.deepEqual(r,{status:200,resultado:'consulta_concluida',vendedor_corresponde:true,marcado_teste:true,pais_brasil:true})
 assert.doesNotMatch(JSON.stringify(r),/privado|ficticio/)
})
test('recusa execução sem autorização válida',async()=>{
 let buscas=0;const banco={rpc:async()=>({data:false,error:null})},enviar=async()=>{buscas++;return Response.json({})}
 assert.equal((await verificarVendedorTeste(req(),{projeto,banco,enviar})).status,401);assert.equal(buscas,0)
})
