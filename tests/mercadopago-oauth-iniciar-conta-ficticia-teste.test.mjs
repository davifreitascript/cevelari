import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iniciarContaFicticiaTeste } from '../supabase/functions/_shared/mercadopago-oauth-iniciar-conta-ficticia-teste.ts'

test('inicia somente com autenticação e estado salvo no namespace separado',async()=>{
 let salvos=0
 const segredo='a'.repeat(32),projeto='https://lutsejvjiinjvzgrjtrw.supabase.co'
 const banco={rpc:async(n,args)=>{assert.equal(n,'mp_split_teste_guardar_oauth_conta');assert.equal(args.p_vendedor_id,'123');salvos++;return {data:true,error:null}}}
 const req=(auth)=>new Request('https://teste.invalid',{method:'POST',headers:{Authorization:auth},body:JSON.stringify({vendedor_id:'123'})})
 assert.equal((await iniciarContaFicticiaTeste(req('Bearer errado'),{projeto,clientId:'12345',segredo,banco})).status,401)
 const r=await iniciarContaFicticiaTeste(req('Bearer '+segredo),{projeto,clientId:'12345',segredo,banco})
 assert.equal(r.status,200);assert.equal(salvos,1)
 const url=new URL(r.url)
 assert.equal(url.searchParams.get('redirect_uri'),projeto+'/functions/v1/mp-split-teste-oauth-conta-ficticia')
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(url.searchParams.has('code_verifier'),false)
})
