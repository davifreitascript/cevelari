import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEfiSandboxAdapter,efiSandboxReceiverFingerprint,EFI_SANDBOX} from '../supabase/functions/_shared/pix2-efi.ts'
import {createPaymentEngine} from '../supabase/functions/_shared/pix2-engine.ts'
const id='12345678-1234-1234-1234-123456789abc'
const raw='E'+'1'.repeat(31), end='TESTE-'+raw
const key='fake-sandbox-key@example.invalid', secret='ab'.repeat(32)
const creds={clientId:'fake-id',clientSecret:'fake-secret',certificatePem:'BEGIN CERTIFICATE',privateKeyPem:'PRIVATE KEY',bindingKeyHex:secret}
const fingerprint=await efiSandboxReceiverFingerprint(key,secret)
const ctx={id,ambiente:'teste',provedor:'efi',modalidade:'api_pix',conta_ref_hash:fingerprint}
const token={token_type:'Bearer',scope:'pix.read',access_token:'fake-token'}
const valid=()=>({endToEndId:raw,txid:'TXSTATIC123',valor:'150.00',horario:'2026-12-22T12:00:00.123456Z',chave:key})
const page=(credit)=>({parametros:{paginacao:{quantidadeDePaginas:1,paginaAtual:0}},pix:[credit]})
function fixture(responses,override=creds){
  const calls=[];let closed=0
  const adapter=createEfiSandboxAdapter(async()=>override,()=>({fetch:async request=>{
    calls.push(request)
    const item=responses.shift()
    if(item instanceof Error) throw item
    return item instanceof Response?item:Response.json(item)
  },close:()=>{closed++}}))
  return {adapter,calls,closed:()=>closed}
}
test('OAuth and authenticated GET are sandbox-only and credit is identified from bank data',async()=>{
 const f=fixture([token,valid()])
 const result=await f.adapter.queryCredit(ctx,end)
 assert.equal(f.calls[0].url,EFI_SANDBOX+'/oauth/token')
 assert.equal(f.calls[0].method,'POST');assert.equal(f.calls[0].redirect,'error')
 assert.equal(f.calls[0].headers.get('authorization'),'Basic '+btoa('fake-id:fake-secret'))
 assert.deepEqual(await f.calls[0].json(),{grant_type:'client_credentials'})
 assert.equal(f.calls[1].url,EFI_SANDBOX+'/v2/pix/'+raw)
 assert.equal(f.calls[1].headers.get('authorization'),'Bearer fake-token')
 assert.equal(result.amountCents,15000);assert.equal(result.accountFingerprint,fingerprint)
 assert.equal(result.endToEndId,end);assert.equal(result.receivedAt,valid().horario)
 assert.equal(f.closed(),1)
})
test('missing receiver key uses exact matching bounded list query',async()=>{
 const f=fixture([token,{...valid(),chave:undefined},page(valid())])
 const r=await f.adapter.queryCredit(ctx,end)
 const u=new URL(f.calls[2].url)
 assert.equal(u.pathname,'/v2/pix');assert.equal(u.searchParams.get('txid'),'TXSTATIC123')
 assert.equal(u.searchParams.get('inicio'),'2026-12-22T11:59:59.123Z')
 assert.equal(r.accountFingerprint,fingerprint)
})
for(const [label,response] of [
 ['different E2E',{...valid(),endToEndId:'E'+'2'.repeat(31)}],
 ['different receiver key',{...valid(),chave:'other-key'}],
 ['dynamic TXID',{...valid(),txid:'a'.repeat(26)}],
 ['invalid amount',{...valid(),valor:'1.234'}],
 ['invalid date',{...valid(),horario:'2026-02-30T12:00:00Z'}],
 ['pending refund',{...valid(),devolucoes:[{status:'EM_PROCESSAMENTO'}]}],
 ['failed bank query',new Response('{}',{status:403})],
 ['oversized payload',new Response('x'.repeat(270000))]
]){
 test('fails closed: '+label,async()=>{
  const f=fixture([token,response]);await assert.rejects(f.adapter.queryCredit(ctx,end))
  assert.equal(f.closed(),1)
 })
}
test('rejects missing receiver evidence and ambiguous page',async()=>{
 for(const p of [page({...valid(),chave:undefined}),page({...valid(),valor:'151.00'}),{...page(valid()),parametros:{paginacao:{quantidadeDePaginas:2,paginaAtual:0}}}]){
  const f=fixture([token,{...valid(),chave:undefined},p])
  await assert.rejects(f.adapter.queryCredit(ctx,end));assert.equal(f.closed(),1)
 }
})
test('read-only scope enforced; production cannot make network call',async()=>{
 const f=fixture([{...token,scope:'pix.read pix.write'}]);await assert.rejects(f.adapter.queryCredit(ctx,end));assert.equal(f.calls.length,1)
 const g=fixture([token,valid()]);await assert.rejects(g.adapter.queryCredit({...ctx,ambiente:'producao'},end));await assert.rejects(g.adapter.queryCredit(ctx,raw));assert.equal(g.calls.length,0)
})
test('stable query identity for same snapshot; changed refund creates new event',async()=>{
 const first=await fixture([token,valid()]).adapter.queryCredit(ctx,end)
 const second=await fixture([token,valid()]).adapter.queryCredit(ctx,end)
 const third=await fixture([token,{...valid(),devolucoes:[{rtrId:'D'+'2'.repeat(31),valor:'10.00',horario:{liquidacao:'2026-12-22T12:01:00Z'},status:'DEVOLVIDO'}]}]).adapter.queryCredit(ctx,end)
 assert.equal(first.eventId,second.eventId);assert.notEqual(third.eventId,first.eventId)
 assert.equal(third.refunds[0].amountCents,1000)
})
test('complete engine contract: adapter can create candidate, not paid status',async()=>{
 const f=fixture([token,valid()])
 const engine=createPaymentEngine({context:async()=>ctx,importCredit:async(c,v)=>{assert.equal(v.amountCents,15000);assert.equal(v.endToEndId,end);return {credito_id:id,resultado:'candidato',repetido:false}}},[f.adapter])
 assert.equal((await engine(id,end)).resultado,'candidato')
})
test('no credentials means no request',async()=>{
 const f=fixture([],null);await assert.rejects(f.adapter.queryCredit(ctx,end));assert.equal(f.calls.length,0)
})
