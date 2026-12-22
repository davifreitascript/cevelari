import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createPaymentEngine,normalizeBankCredit,rpcLedger} from '../supabase/functions/_shared/pix2-engine.ts'
const id='a1234567-1234-4321-9876-123456789abc'
const end='TESTE-ABCDEF123456'
const ctx={id,ambiente:'teste',provedor:'fixture',modalidade:'api_pix',conta_ref_hash:'a'.repeat(64)}
const valid=()=>({eventId:'consulta-1',provider:'fixture',accountFingerprint:ctx.conta_ref_hash,endToEndId:end,
  txid:'TXID123',direction:'credit',status:'settled',amountCents:1500,receivedAt:'2026-12-22T12:00:00.123456Z',refunds:[]})
const result={credito_id:id,resultado:'candidato',repetido:false}
function setup(raw=valid(),context=ctx,adapters){
  const calls=[]
  const ledger={context:async()=>context,importCredit:async(c,p)=>{calls.push(p);return result}}
  const mock={provider:'fixture',modality:'api_pix',queryCredit:async()=>raw}
  return {run:createPaymentEngine(ledger,adapters??[mock]),calls}
}
test('valid independent credit is normalized and imported as candidate only',async()=>{
  const {run,calls}=setup()
  assert.deepEqual(await run(id,end),result)
  assert.equal(calls.length,1)
  assert.equal(calls[0].receivedAt,'2026-12-22T12:00:00.123456Z')
  assert.equal(calls[0].amountCents,1500)
})
for(const [label,patch] of [
  ['outgoing',{direction:'debit'}],['not settled',{status:'pending'}],['different account',{accountFingerprint:'b'.repeat(64)}],
  ['different provider',{provider:'other'}],['different E2E',{endToEndId:'TESTE-DIFFERENT1'}],['fractional cents',{amountCents:1.5}],
  ['unsafe value',{amountCents:Number.MAX_SAFE_INTEGER}],['invalid date',{receivedAt:'2026-02-30T12:00:00Z'}],
  ['invalid TXID',{txid:'***'}],['missing refund evidence',{refunds:undefined}],
  ['pending refund',{refunds:[{status:'pending',reference:'refund-1',amountCents:100,occurredAt:'2026-12-22T12:01:00Z'}]}],
  ['excess refund',{refunds:[{status:'settled',reference:'refund-1',amountCents:1501,occurredAt:'2026-12-22T12:01:00Z'}]}],
  ['duplicate refund',{refunds:Array(2).fill({status:'settled',reference:'refund-1',amountCents:100,occurredAt:'2026-12-22T12:01:00Z'})}]
]){
  test('rejects '+label+' without ledger write',async()=>{
    const {run,calls}=setup({...valid(),...patch})
    await assert.rejects(run(id,end),/PIX2_/)
    assert.equal(calls.length,0)
  })
}
test('missing TXID remains null for review; refunds canonical order',()=>{
  const c=normalizeBankCredit({...valid(),txid:null,refunds:['z','a'].map(reference=>({status:'settled',reference,amountCents:100,occurredAt:'2026-12-22T12:01:00Z'}))},ctx,end)
  assert.equal(c.txid,null)
  assert.deepEqual(c.refunds.map(r=>r.referencia),['a','z'])
})
test('rejects disabled connection, unavailable adapter and production E2E',async()=>{
  for(const s of [setup(valid(),null),setup(valid(),ctx,[]),setup(valid(),{...ctx,ambiente:'producao'})]){
    await assert.rejects(s.run(id,end),/PIX2_/);assert.equal(s.calls.length,0)
  }
  const {run,calls}=setup()
  await assert.rejects(run(id,'E'+'1'.repeat(31)),/PIX2_/)
  assert.equal(calls.length,0)
})
test('independent adapter must be called for each retry, no guest supplied amounts',async()=>{
  let queries=0;let imports=0
  const run=createPaymentEngine({context:async()=>ctx,importCredit:async()=>({...result,repetido:++imports>1})},
    [{provider:'fixture',modality:'api_pix',queryCredit:async()=>{queries++;return valid()}}])
  assert.equal((await run(id,end)).repetido,false)
  assert.equal((await run(id,end)).repetido,true)
  assert.equal(queries,2)
})
test('RPC contract uses narrow backend gateway and hides raw errors',async()=>{
  const calls=[]
  const ledger=rpcLedger({rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='pix2_motor_contexto'?ctx:result,error:null}}})
  const run=createPaymentEngine(ledger,[{provider:'fixture',modality:'api_pix',queryCredit:async()=>valid()}])
  await run(id,end)
  assert.deepEqual(calls.map(c=>c[0]),['pix2_motor_contexto','pix2_motor_importar'])
  assert.equal(calls[1][1].p_valor_centavos,1500)
  const bad=rpcLedger({rpc:async()=>({data:null,error:'SECRET'})})
  await assert.rejects(bad.context(id),e=>e.message==='PIX2_LEDGER_INDISPONIVEL')
})
test('SQL keeps test-only, privileged gate, atomic lock and no payment mutation',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/20261222185008_pix2_motor_conciliacao.sql',import.meta.url),'utf8')
  assert.match(sql,/a.ambiente<>'teste'/)
  assert.match(sql,/h.habilitada and h.permitido_ate>now\(\)/)
  assert.match(sql,/pg_advisory_xact_lock/)
  assert.match(sql,/PIX2_EVENTO_CONFLITANTE/)
  assert.match(sql,/PIX2_CREDITO_CONFLITANTE/)
  assert.match(sql,/PIX2_DEVOLUCAO_CONFLITANTE/)
  assert.match(sql,/pix2_motor_observar\(item\)/)
  assert.doesNotMatch(sql,/(?:update|insert into) public\.contribuicoes_pix_direto/i)
  assert.match(sql,/grant execute on function public.pix2_motor_importar\([^;]+to service_role;/)
})
