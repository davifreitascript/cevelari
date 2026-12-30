import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {classificarMarketplace,consultarMarketplace,validarWebhookMarketplace} from '../supabase/functions/_shared/mercadopago-marketplace-conciliacao-producao.ts'
const x={id:'12345678-1234-4123-8123-123456789012',lease:'12345678-1234-4123-8123-123456789013',vendedor_id:'12345',pagamento_id:'67890',valor_centavos:5000,comissao_centavos:250,access_token:'APP_USR-token-sintetico'}
const pagamento={id:67890,collector_id:12345,external_reference:x.id,live_mode:true,currency_id:'BRL',payment_method_id:'pix',transaction_amount:50,application_fee:2.5,transaction_amount_refunded:0,status:'approved',status_detail:'accredited',date_last_updated:'2026-12-29T18:00:00Z'}
test('aprovação exige dados financeiros íntegros',()=>{
 assert.equal(classificarMarketplace(pagamento,x).status,'pago')
 for(const campo of ['live_mode','collector_id','external_reference','currency_id','payment_method_id','transaction_amount','application_fee','transaction_amount_refunded','id','date_last_updated']){
  assert.equal(classificarMarketplace({...pagamento,[campo]:null},x).ok,false,campo)
 }
})
test('reembolsos e disputas não são pagamentos aprovados',()=>{
 assert.equal(classificarMarketplace({...pagamento,status:'refunded',transaction_amount_refunded:50},x).status,'reembolsado')
 assert.equal(classificarMarketplace({...pagamento,transaction_amount_refunded:10},x).status,'reembolso_parcial')
 assert.equal(classificarMarketplace({...pagamento,status:'charged_back'},x).status,'em_disputa')
 assert.equal(classificarMarketplace({...pagamento,status:'pending'},x).ok,false)
})
test('consulta não cria pagamentos e exige conta real',async()=>{
 const calls=[]
 const fake=async(url,opts)=>{calls.push(opts.method);return Response.json(url.includes('users/me')?{id:12345,site_id:'MLB',tags:[]}:pagamento)}
 assert.equal((await consultarMarketplace(x,fake)).status,'pago')
 assert.deepEqual(calls,['GET','GET'])
 assert.equal((await consultarMarketplace(x,async()=>Response.json({id:12345,site_id:'MLB',tags:['test_user']}))).motivo,'conta_invalida')
})
test('busca de criação incerta exige resultado único',async()=>{
 const fake=async(url)=>Response.json(url.includes('users/me')?{id:12345,site_id:'MLB',tags:[]}:url.includes('/search')?{paging:{total:2},results:[pagamento,pagamento]}:pagamento)
 assert.equal((await consultarMarketplace({...x,pagamento_id:null},fake)).motivo,'divergencia')
})
test('webhook rejeita assinatura inválida, ambiente fictício e replay antigo',async()=>{
 const agora=Date.now(),ts=String(Math.floor(agora/1000)),secret='apenas-ficticio',reqId='teste-1'
 const sig=createHmac('sha256',secret).update('id:67890;request-id:'+reqId+';ts:'+ts+';').digest('hex')
 const req=(live=true,signature=sig)=>new Request('https://example.test/?data.id=67890',{method:'POST',headers:{'x-signature':'ts='+ts+',v1='+signature,'x-request-id':reqId},body:JSON.stringify({type:'payment',live_mode:live,data:{id:'67890'}})})
 assert.equal(await validarWebhookMarketplace(req(),secret,agora),'67890')
 assert.equal(await validarWebhookMarketplace(req(false),secret,agora),null)
 assert.equal(await validarWebhookMarketplace(req(false,'0'.repeat(64)),secret,agora),null)
 assert.equal(await validarWebhookMarketplace(req(),secret,agora+11*60000),null)
})
