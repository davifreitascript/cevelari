import test from 'node:test'
import assert from 'node:assert/strict'
import {validarTokenLive,verificarVendedorLive} from '../supabase/functions/_shared/mercadopago-oauth-producao.ts'
const t={live_mode:true,user_id:123456,access_token:'APP_USR-sintetico',refresh_token:'refresh-sintetico',expires_in:100000,scope:'read write offline_access'}
test('OAuth aceita somente token LIVE, com escopos e identidade esperados',()=>{
 assert.equal(validarTokenLive(t)?.vendedor,'123456')
 assert.equal(validarTokenLive({...t,live_mode:false}),null)
 assert.equal(validarTokenLive({...t,scope:'read write'}),null)
 assert.equal(validarTokenLive(t,'123457'),null)
 assert.equal(validarTokenLive({...t,access_token:'TEST-sintetico'}),null)
})
test('verifica perfil brasileiro sem enviar dados de pagador e apenas GET',async()=>{
 const calls=[];const f=async(url,opts)=>{calls.push(opts.method);return Response.json(url.includes('users/me')?{id:123456,site_id:'MLB',tags:[]}:[{id:'pix',status:'active',payment_type_id:'bank_transfer'}])}
 assert.equal(await verificarVendedorLive(validarTokenLive(t),f),true)
 assert.deepEqual(calls,['GET','GET'])
 assert.equal(await verificarVendedorLive(validarTokenLive(t),async()=>Response.json({id:123456,site_id:'MLB',tags:['test_user']})),null)
})
