import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cpfValido,validarPagador,validarCriacaoPiloto,codigosFalhaProvedor,buscaPilotoAnteriorVazia} from '../supabase/functions/_shared/mercadopago-piloto-producao.ts'
test('validação de CPF matemático e aceite',()=>{
 assert.equal(cpfValido('52998224725'),true)
 assert.equal(cpfValido('11111111111'),false)
 assert.equal(cpfValido('52998224726'),false)
 assert.equal(validarPagador({nome:'Teste',sobrenome:'Unitário',email:'teste@example.test',cpf:'52998224725',aceite:false,kyc_confirmado:true}),null)
})
test('QR exige correspondência integral e modo real',()=>{
 const id='12345678-1234-4123-8123-123456789012',vendedor='12345'
 const p={id:67890,live_mode:true,collector_id:12345,external_reference:id,currency_id:'BRL',payment_method_id:'pix',transaction_amount:5,application_fee:0.25,status:'pending',date_of_expiration:new Date(Date.now()+60000).toISOString(),point_of_interaction:{transaction_data:{qr_code:'QR-SINTETICO'}}}
 assert.ok(validarCriacaoPiloto(p,id,vendedor,25))
 for(const key of ['live_mode','collector_id','external_reference','currency_id','payment_method_id','transaction_amount','application_fee','status'])assert.equal(validarCriacaoPiloto({...p,[key]:null},id,vendedor,25),null,key)
})

test('telemetria só extrai códigos numéricos curtos, sem dados pessoais ou mensagens',()=>{
 assert.deepEqual(codigosFalhaProvedor({message:'EMAIL_PRIVADO',cause:[{code:23,description:'CPF 12345678901'},{code:'4000'},{code:23},{code:'12345678901'},{code:'APP_USR-SEGREDO'},{code:{}},null]}),['23','4000'])
 assert.deepEqual(codigosFalhaProvedor({error:'bad_request',message:'dados privados'}),[])
 assert.deepEqual(codigosFalhaProvedor(null),[])
})

test('segunda tentativa só considera busca explicitamente vazia',()=>{
 assert.equal(buscaPilotoAnteriorVazia({paging:{total:0},results:[]}),true)
 for(const p of [null,{}, {paging:{total:'0'},results:[]},{paging:{total:1},results:[]},{paging:{total:0},results:[{}]},{paging:{total:0},results:null}])assert.equal(buscaPilotoAnteriorVazia(p),false)
})

test('segunda reserva começa desativada, mantém histórico e limite de dois pilotos',()=>{
 const sql=readFileSync(new URL('../supabase/production-staging/mp_marketplace_piloto_segundo.sql',import.meta.url),'utf8')
 const edge=readFileSync(new URL('../supabase/functions/mp-marketplace-prod-piloto/index.ts',import.meta.url),'utf8')
 assert.match(sql,/piloto_segunda_ativo boolean not null default false/)
 assert.match(sql,/piloto_ordem in \(1,2\)/)
 assert.match(sql,/create unique index mp_marketplace_piloto_ordem_unica/)
 assert.match(sql,/set piloto_segunda_ativo=false/)
 assert.doesNotMatch(sql,/delete from mp_marketplace\.pagamentos/i)
 assert.match(sql,/p\.id=p_anterior and p\.piloto_ordem=1 for update/)
 assert.match(sql,/grant execute on function public\.mp_marketplace_reservar_segundo_piloto\([^)]*\) to service_role/)
 assert.ok(edge.indexOf("buscaPilotoAnteriorVazia(await busca.json())")<edge.indexOf("service.rpc('mp_marketplace_reservar_segundo_piloto'"))
 assert.ok(edge.indexOf("service.rpc('mp_marketplace_segundo_piloto_pode_criar'")<edge.indexOf("etapa='criar_pagamento'"))
 assert.match(edge,/'X-Idempotency-Key':x.id/)
})
