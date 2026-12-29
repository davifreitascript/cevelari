import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarOrderPixTeste, statusOrderPixTeste } from '../supabase/functions/_shared/mercadopago-orders-teste.ts'

test('order de teste usa somente valores fictícios e mantém valores consistentes', () => {
  const order = criarOrderPixTeste('teste_123')
  assert.equal(order.external_reference, 'teste_123')
  assert.equal(order.total_amount, order.transactions.payments[0].amount)
  assert.equal(order.payer.first_name, 'APRO')
  assert.equal(order.transactions.payments[0].payment_method.id, 'pix')
  assert.throws(() => criarOrderPixTeste(''))
  assert.throws(() => criarOrderPixTeste('invalida espaço'))
  assert.throws(() => criarOrderPixTeste('a'.repeat(65)))
})

test('somente o status acreditado é considerado aprovado', () => {
  assert.equal(statusOrderPixTeste({status:'processed',status_detail:'accredited'}), 'aprovado')
  assert.equal(statusOrderPixTeste({status:'action_required',status_detail:'waiting_transfer'}), 'pendente')
  assert.equal(statusOrderPixTeste({status:'processed'}), 'outro')
  assert.equal(statusOrderPixTeste({status:'refunded',status_detail:'accredited'}), 'outro')
})

test('envia order fictícia apenas pelo transporte fornecido e não expõe token', async () => {
  const { criarOrderFicticia } = await import('../supabase/functions/_shared/mercadopago-orders-cliente-teste.ts')
  let chamada
  const enviar = async (url, opcoes) => {
    chamada = { url, opcoes }
    return Response.json({id:'ORDTESTE123',status:'action_required',status_detail:'waiting_transfer'})
  }
  const id = '9f16c92c-4229-4b09-ae8f-477415f1d2f1'
  const result = await criarOrderFicticia('teste_123', id, 'segredo-ficticio', enviar)
  assert.deepEqual(result, {id:'ORDTESTE123',status:'pendente'})
  assert.equal(chamada.url, 'https://api.mercadopago.com/v1/orders')
  assert.equal(chamada.opcoes.headers['X-Idempotency-Key'], id)
  assert.equal(JSON.parse(chamada.opcoes.body).payer.first_name, 'APRO')
  assert.doesNotMatch(JSON.stringify(result), /segredo-ficticio/)
})

test('recusa entradas e respostas inválidas sem divulgar detalhes do provedor', async () => {
  const { criarOrderFicticia } = await import('../supabase/functions/_shared/mercadopago-orders-cliente-teste.ts')
  const id = '9f16c92c-4229-4b09-ae8f-477415f1d2f1'
  let chamadas = 0
  const negar = async () => { chamadas++; return new Response('segredo', {status:403}) }
  await assert.rejects(criarOrderFicticia('x','inválido','token',negar))
  assert.equal(chamadas,0)
  await assert.rejects(criarOrderFicticia('x',id,'token',negar), /Mercado Pago recusou/)
  await assert.rejects(criarOrderFicticia('x',id,'token',async()=>Response.json({id:'inválido'})), /Resposta de teste inválida/)
})

test('consulta order fictícia e exige referência, valor e confirmação do pagamento', async () => {
  const { consultarOrderFicticia } = await import('../supabase/functions/_shared/mercadopago-orders-cliente-teste.ts')
  const dados = {
    id:'ORDTESTE123', external_reference:'teste_123', total_amount:'50.00',
    status:'processed', status_detail:'accredited',
    transactions:{payments:[{amount:'50.00',status:'processed',status_detail:'accredited',payment_method:{id:'pix',type:'bank_transfer'}}]},
  }
  const consultar = async (body) => consultarOrderFicticia('ORDTESTE123','teste_123','segredo-ficticio',async(url,opts)=>{
    assert.equal(url,'https://api.mercadopago.com/v1/orders/ORDTESTE123')
    assert.equal(opts.method,'GET')
    return Response.json(body)
  })
  assert.equal((await consultar(dados)).status, 'aprovado')
  assert.equal((await consultar({...dados,transactions:{payments:[{...dados.transactions.payments[0],status:'pending'}]}})).status, 'outro')
  await assert.rejects(consultar({...dados,external_reference:'outra'}),/incompatível/)
  await assert.rejects(consultar({...dados,total_amount:'5.00'}),/incompatível/)
  await assert.rejects(consultar({...dados,transactions:{payments:[]}}),/incompatível/)
  await assert.rejects(consultar({...dados,transactions:{payments:[{...dados.transactions.payments[0],payment_method:{id:'card',type:'credit_card'}}]}}),/incompatível/)
})

test('notificação rejeita assinatura inválida antes de consultar dados', async () => {
  const { processarNotificacaoOrderTeste } = await import('../supabase/functions/_shared/mercadopago-orders-notificacao-teste.ts')
  let consultas = 0
  const req = new Request('https://teste.invalid/?data.id=ORDTESTE123', {method:'POST',headers:{'x-signature':'falso','x-request-id':'req'},body:JSON.stringify({type:'order',live_mode:false,data:{id:'ORDTESTE123'}})})
  const resultado = await processarNotificacaoOrderTeste(req, {
    verificar: async()=>false, buscarReferencia:async()=>{consultas++;return 'teste'}, tokenDeTeste:'teste',
    enviar:async()=>{consultas++;return Response.json({})},
  })
  assert.equal(resultado.status,401)
  assert.equal(consultas,0)
})

test('notificação de produção é recusada e não consulta a order', async () => {
  const { processarNotificacaoOrderTeste } = await import('../supabase/functions/_shared/mercadopago-orders-notificacao-teste.ts')
  let consultas=0
  const req=new Request('https://teste.invalid/?data.id=ORDTESTE123',{method:'POST',headers:{'x-signature':'simulada','x-request-id':'req'},body:JSON.stringify({type:'order',live_mode:true,data:{id:'ORDTESTE123'}})})
  const resultado=await processarNotificacaoOrderTeste(req,{
    verificar:async()=>true,buscarReferencia:async()=>{consultas++;return 'teste'},tokenDeTeste:'teste',
    enviar:async()=>{consultas++;return Response.json({})},
  })
  assert.equal(resultado.status,400)
  assert.equal(consultas,0)
})

test('notificação válida consulta o provedor usando referência armazenada', async () => {
  const { processarNotificacaoOrderTeste } = await import('../supabase/functions/_shared/mercadopago-orders-notificacao-teste.ts')
  const req=new Request('https://teste.invalid/?data.id=ORDTESTE123',{method:'POST',headers:{'x-signature':'simulada','x-request-id':'req'},body:JSON.stringify({type:'order',live_mode:false,data:{id:'ORDTESTE123',external_reference:'nao-confiavel'}})})
  const resultado=await processarNotificacaoOrderTeste(req,{
    verificar:async()=>true,buscarReferencia:async()=> 'teste_123',tokenDeTeste:'teste',
    enviar:async()=>Response.json({id:'ORDTESTE123',external_reference:'teste_123',total_amount:'50.00',status:'processed',status_detail:'accredited',transactions:{payments:[{amount:'50.00',status:'processed',status_detail:'accredited',payment_method:{id:'pix',type:'bank_transfer'}}]}}),
  })
  assert.deepEqual(resultado,{status:200,resultado:'aprovado'})
})

test('verifica assinatura real e rejeita alterações, campos duplicados e segredo incorreto', async () => {
  const { createHmac } = await import('node:crypto')
  const { criarVerificadorAssinaturaTeste } = await import('../supabase/functions/_shared/mercadopago-orders-assinatura-teste.ts')
  const ts = '1798500000'
  const id = 'ORDTESTE123'
  const req = 'requisicao-teste'
  const segredo = 'segredo-ficticio'
  const hash = createHmac('sha256',segredo).update(`id:${id};request-id:${req};ts:${ts};`).digest('hex')
  const validar = criarVerificadorAssinaturaTeste(segredo)
  assert.equal(await validar(`ts=${ts},v1=${hash}`,req,id),true)
  assert.equal(await validar(`ts=${ts},v1=${hash}`,req,'ORDOUTRA'),false)
  assert.equal(await validar(`ts=${ts},v1=${hash}`,'outro',id),false)
  assert.equal(await validar(`ts=${ts},v1=${hash},v1=${hash}`,req,id),false)
  assert.equal(await validar(`ts=${ts},v1=inválida`,req,id),false)
  assert.equal(await criarVerificadorAssinaturaTeste('outro')(`ts=${ts},v1=${hash}`,req,id),false)
  assert.throws(()=>criarVerificadorAssinaturaTeste(''))
})

test('processa uma notificação simulada usando a verificação real', async () => {
  const { createHmac } = await import('node:crypto')
  const { criarVerificadorAssinaturaTeste } = await import('../supabase/functions/_shared/mercadopago-orders-assinatura-teste.ts')
  const { processarNotificacaoOrderTeste } = await import('../supabase/functions/_shared/mercadopago-orders-notificacao-teste.ts')
  const hash = createHmac('sha256','chave-ficticia').update('id:ORDTESTE123;request-id:req;ts:1798500000;').digest('hex')
  const req = new Request('https://teste.invalid/?data.id=ORDTESTE123',{method:'POST',headers:{'x-signature':`ts=1798500000,v1=${hash}`,'x-request-id':'req'},body:JSON.stringify({type:'order',live_mode:false,data:{id:'ORDTESTE123'}})})
  const resultado = await processarNotificacaoOrderTeste(req,{
    verificar:criarVerificadorAssinaturaTeste('chave-ficticia'),buscarReferencia:async()=> 'teste_123',tokenDeTeste:'teste',
    enviar:async()=>Response.json({id:'ORDTESTE123',external_reference:'teste_123',total_amount:'50.00',status:'processed',status_detail:'accredited',transactions:{payments:[{amount:'50.00',status:'processed',status_detail:'accredited',payment_method:{id:'pix',type:'bank_transfer'}}]}}),
  })
  assert.deepEqual(resultado,{status:200,resultado:'aprovado'})
})

test('webhook só confirma após persistir e rejeita assinatura e order desconhecida', async () => {
  const { receberWebhookNaFila } = await import('../supabase/functions/_shared/mercadopago-orders-fila-teste.ts')
  const req = () => new Request('https://teste.invalid/?data.id=ORDTESTE123',{method:'POST',headers:{'x-signature':'ficticia','x-request-id':'request-123'},body:JSON.stringify({type:'order',live_mode:false,data:{id:'ORDTESTE123'}})})
  let chamadas = 0
  const banco = {rpc:async(nome,args)=>{chamadas++;assert.equal(nome,'mp_teste_receber_evento');assert.equal(args.p_evento_id,'request-123');return {data:true,error:null}}}
  assert.equal((await receberWebhookNaFila(req(),banco,async()=>false)).status,401)
  assert.equal(chamadas,0)
  assert.deepEqual(await receberWebhookNaFila(req(),banco,async()=>true),{status:200,resultado:'enfileirado'})
  assert.equal((await receberWebhookNaFila(req(),{rpc:async()=>({data:false,error:null})},async()=>true)).status,503)
  assert.equal((await receberWebhookNaFila(req(),{rpc:async()=>{throw new Error('db')}},async()=>true)).status,503)
})

test('processador grava resultado e devolve evento à fila quando a consulta falha', async () => {
  const { processarFilaTeste } = await import('../supabase/functions/_shared/mercadopago-orders-fila-teste.ts')
  const evento={evento_id:'request-123',order_id:'ORDTESTE123',referencia:'teste_123',tentativa:'uuid'}
  const chamadas=[]
  const banco={rpc:async(nome,args)=>{chamadas.push({nome,args});return {data:nome==='mp_teste_reivindicar_evento'?[evento]:true,error:null}}}
  const resposta=()=>Response.json({id:'ORDTESTE123',external_reference:'teste_123',total_amount:'50.00',status:'processed',status_detail:'accredited',transactions:{payments:[{amount:'50.00',status:'processed',status_detail:'accredited',payment_method:{id:'pix',type:'bank_transfer'}}]}})
  assert.deepEqual(await processarFilaTeste(banco,'teste',async()=>resposta()),{status:200,resultado:'aprovado'})
  assert.equal(chamadas[1].nome,'mp_teste_finalizar_consulta')
  assert.equal(chamadas[1].args.p_resultado,'aprovado')
  chamadas.length=0
  assert.equal((await processarFilaTeste(banco,'teste',async()=>{throw new Error('rede')})).status,503)
  assert.equal(chamadas[1].nome,'mp_teste_finalizar_evento')
  assert.equal(chamadas[1].args.p_concluido,false)
  assert.equal((await processarFilaTeste({rpc:async()=>({data:[],error:null})},'teste',async()=>resposta())).resultado,'fila_vazia')
})

test('endpoints aceitam apenas projeto de teste e segredo correto para o processador', async () => {
 const { projetoDeTeste, autorizarProcessador } = await import('../supabase/functions/_shared/mercadopago-orders-seguranca-teste.ts')
 assert.equal(projetoDeTeste('https://lutsejvjiinjvzgrjtrw.supabase.co'),true)
 assert.equal(projetoDeTeste('https://gspxzzwlpbubbzhxhfpi.supabase.co'),false)
 assert.equal(projetoDeTeste(undefined),false)
 const segredo='x'.repeat(32)
 assert.equal(await autorizarProcessador('Bearer '+segredo,segredo),true)
 assert.equal(await autorizarProcessador('Bearer '+ 'y'.repeat(32),segredo),false)
 assert.equal(await autorizarProcessador(null,segredo),false)
 assert.equal(await autorizarProcessador('Bearer pequeno','pequeno'),false)
})
test('recusa timestamps ausentes, duplicados ou fora da janela de teste', async () => {
 const { assinaturaDentroDoPrazo } = await import('../supabase/functions/_shared/mercadopago-orders-seguranca-teste.ts')
 const agora=1798500000000
 assert.equal(assinaturaDentroDoPrazo('ts=1798500000,v1=abc',agora),true)
 assert.equal(assinaturaDentroDoPrazo('ts=1798500000000,v1=abc',agora),true)
 assert.equal(assinaturaDentroDoPrazo('ts=1798499000,v1=abc',agora),false)
 assert.equal(assinaturaDentroDoPrazo('ts=1798500000,ts=1798500000',agora),false)
 assert.equal(assinaturaDentroDoPrazo('v1=abc',agora),false)
})

test('criação de teste reutiliza reserva e só confirma após salvar a order', async () => {
 const { criarUmaOrderDeTeste } = await import('../supabase/functions/_shared/mercadopago-orders-criar-teste.ts')
 const id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
 let orderId=null, chamadas=0, falharSalvar=true
 const banco={rpc:async(nome,args)=>{
   if(nome==='mp_teste_reservar_order') return {data:[{referencia:'celevari-teste-orders',idempotencia:id,order_id:orderId}],error:null}
   assert.equal(nome,'mp_teste_salvar_order')
   assert.equal(args.p_idempotencia,id)
   if(falharSalvar) return {data:null,error:'falha'}
   orderId=args.p_order_id; return {data:true,error:null}
 }}
 const enviar=async(_url,opts)=>{
   chamadas++
   assert.equal(opts.headers['X-Idempotency-Key'],id)
   return Response.json({id:'ORDTESTE123',status:'action_required',status_detail:'waiting_transfer'})
 }
 assert.equal((await criarUmaOrderDeTeste(banco,'token-ficticio',enviar)).status,503)
 falharSalvar=false
 assert.equal((await criarUmaOrderDeTeste(banco,'token-ficticio',enviar)).resultado,'order_registrada')
 assert.equal((await criarUmaOrderDeTeste(banco,'token-ficticio',enviar)).resultado,'order_ja_registrada')
 assert.equal(chamadas,2)
})

test('diagnóstico testa a assinatura em minúsculas sem aceitar variante incorreta', async () => {
 const {createHmac} = await import('node:crypto')
 const {criarVerificadorAssinaturaTeste} = await import('../supabase/functions/_shared/mercadopago-orders-assinatura-teste.ts')
 const hash=createHmac('sha256','ficticio').update('id:ordteste123;request-id:req;ts:1798500000;').digest('hex')
 const sig=`ts=1798500000,v1=${hash}`
 assert.equal(await criarVerificadorAssinaturaTeste('ficticio')(sig,'req','ORDTESTE123'),false)
 assert.equal(await criarVerificadorAssinaturaTeste('ficticio',true)(sig,'req','ORDTESTE123'),true)
})

test('segunda order fictícia usa reserva separada e é idempotente', async () => {
 const {criarSegundaOrderDeTeste}=await import('../supabase/functions/_shared/mercadopago-orders-criar-2-teste.ts')
 const id='9f16c92c-4229-4b09-ae8f-477415f1d2f1'
 let orderId=null, chamadas=0
 const banco={rpc:async(nome,args)=>{
   if(nome==='mp_teste_reservar_order_2') return {data:[{referencia:'celevari-teste-orders-2',idempotencia:id,order_id:orderId}],error:null}
   assert.equal(nome,'mp_teste_salvar_order_2')
   assert.equal(args.p_idempotencia,id)
   orderId=args.p_order_id; return {data:true,error:null}
 }}
 const enviar=async(_url,opts)=>{chamadas++;assert.equal(opts.headers['X-Idempotency-Key'],id);assert.equal(JSON.parse(opts.body).external_reference,'celevari-teste-orders-2');return Response.json({id:'ORDTESTE222',status:'action_required',status_detail:'waiting_transfer'})}
 assert.equal((await criarSegundaOrderDeTeste(banco,'token-ficticio',enviar)).resultado,'order_registrada')
 assert.equal((await criarSegundaOrderDeTeste(banco,'token-ficticio',enviar)).resultado,'order_ja_registrada')
 assert.equal(chamadas,1)
})

test('webhook aciona processador automaticamente somente após receber evento', async () => {
 const {receberEProcessarTeste}=await import('../supabase/functions/_shared/mercadopago-orders-automatico-teste.ts')
 let execucoes=0
 const processar=async()=>{execucoes++;return {status:200,resultado:'aprovado'}}
 assert.equal((await receberEProcessarTeste(async()=>({status:401,resultado:'invalido'}),processar)).status,401)
 assert.equal(execucoes,0)
 assert.equal((await receberEProcessarTeste(async()=>({status:200,resultado:'enfileirado'}),processar)).status,200)
 assert.equal(execucoes,1)
 assert.equal((await receberEProcessarTeste(async()=>({status:200,resultado:'enfileirado'}),async()=>({status:503,resultado:'erro'}))).status,503)
 assert.equal((await receberEProcessarTeste(async()=>({status:200,resultado:'enfileirado'}),async()=>{throw new Error('offline')})).status,503)
})
