import { test } from 'node:test'
import assert from 'node:assert/strict'
import { callbackContaFicticiaTeste, usuarioFicticioConfirmado } from '../supabase/functions/_shared/mercadopago-oauth-conta-ficticia-teste.ts'

const projeto='https://lutsejvjiinjvzgrjtrw.supabase.co',state='a'.repeat(43),verificador='b'.repeat(43)
const req=()=>new Request(`${projeto}/?state=${state}&code=code-ficticio`)
const credencial={user_id:123,access_token:'APP_USR-ficticio',refresh_token:'refresh-ficticio',expires_in:3600}
const perfil={id:123,site_id:'MLB',tags:['test_user']}

test('somente reconhece conta de teste brasileira com ID correto',()=>{
 assert.equal(usuarioFicticioConfirmado(perfil,'123'),true)
 for(const mod of [{id:124},{site_id:'MLA'},{tags:[]},{tags:null}]) assert.equal(usuarioFicticioConfirmado({...perfil,...mod},'123'),false)
})
test('consulta identidade no provedor antes de gravar qualquer credencial',async()=>{
 const chamadas=[]
 const banco={rpc:async(n)=>{chamadas.push(n);return n==='mp_split_teste_consumir_oauth_conta'?{data:[{verificador,vendedor_id:'123'}],error:null}:{data:true,error:null}}}
 const enviar=async(url,opts)=>{chamadas.push(url);if(opts.method==='POST'){assert.equal(JSON.parse(opts.body).test_token,'false');return Response.json(credencial)};return Response.json(perfil)}
 const r=await callbackContaFicticiaTeste(req(),{projeto,clientId:'12345',clientSecret:'ficticio',banco,enviar,agora:()=>0})
 assert.equal(r.resultado,'conta_ficticia_verificada')
 assert.deepEqual(chamadas,['mp_split_teste_consumir_oauth_conta','https://api.mercadopago.com/oauth/token','https://api.mercadolibre.com/users/me','mp_split_teste_salvar_conta_ficticia'])
 assert.doesNotMatch(JSON.stringify(r),/ficticio/)
})
test('não grava conta real, outro vendedor ou perfil não confirmado',async()=>{
 let salvos=0
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_oauth_conta'?{data:[{verificador,vendedor_id:'123'}],error:null}:(salvos++,{data:true,error:null})}
 for(const p of [{...perfil,tags:[]},{...perfil,id:124},{...perfil,site_id:'MLA'}]){
  const enviar=async(_url,opts)=>opts.method==='POST'?Response.json(credencial):Response.json(p)
  const r=await callbackContaFicticiaTeste(req(),{projeto,clientId:'12345',clientSecret:'ficticio',banco,enviar,agora:()=>0})
  assert.equal(r.status,403)
 }
 assert.equal(salvos,0)
})
test('não grava credencial com ID diferente e não consulta perfil com ela',async()=>{
 let salvos=0,perfis=0
 const banco={rpc:async(n)=>n==='mp_split_teste_consumir_oauth_conta'?{data:[{verificador,vendedor_id:'123'}],error:null}:(salvos++,{data:true,error:null})}
 const enviar=async(_url,opts)=>{if(opts.method==='GET')perfis++;return Response.json({...credencial,user_id:124})}
 const r=await callbackContaFicticiaTeste(req(),{projeto,clientId:'12345',clientSecret:'ficticio',banco,enviar,agora:()=>0})
 assert.equal(r.status,503);assert.equal(salvos,0);assert.equal(perfis,0)
})
