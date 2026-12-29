[object Object]
test('diagnóstico testa a assinatura em minúsculas sem aceitar variante incorreta', async () => {
 const {createHmac} = await import('node:crypto')
 const {criarVerificadorAssinaturaTeste} = await import('../supabase/functions/_shared/mercadopago-orders-assinatura-teste.ts')
 const hash=createHmac('sha256','ficticio').update('id:ordteste123;request-id:req;ts:1798500000;').digest('hex')
 const sig=`ts=1798500000,v1=${hash}`
 assert.equal(await criarVerificadorAssinaturaTeste('ficticio')(sig,'req','ORDTESTE123'),false)
 assert.equal(await criarVerificadorAssinaturaTeste('ficticio',true)(sig,'req','ORDTESTE123'),true)
})
