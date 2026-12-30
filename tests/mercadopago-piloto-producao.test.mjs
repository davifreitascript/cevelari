import test from 'node:test'
import assert from 'node:assert/strict'
import {cpfValido,validarPagador,validarCriacaoPiloto,codigosFalhaProvedor} from '../supabase/functions/_shared/mercadopago-piloto-producao.ts'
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
