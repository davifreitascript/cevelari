import { test } from 'node:test'
import assert from 'node:assert/strict'
import { processarManutencao } from '../supabase/functions/processar-manutencao/handler.ts'
const item={id:'00000000-0000-4000-8000-000000000001',tentativa_id:'00000000-0000-4000-8000-000000000002',email:'teste@example.invalid',mensagem:'Teste',previsao_fim:'2030-01-01T16:00:00Z'}
const request=(secret='segredo',method='POST')=>new Request('https://example.invalid',{method,headers:{'x-notificacoes-secret':secret}})
function ambiente(response, options={}) {
  const chamadas=[]
  return { chamadas, deps:{segredo:'segredo',chave:'chave',banco:()=>({rpc:async(nome,args)=>{chamadas.push({nome,args});if(nome==='reivindicar_email_manutencao')return options.claimError?{data:null,error:{}}:{data:options.vazio?[]:[item],error:null}; return options.failFinish?{data:false,error:null}:{data:true,error:null}}}),transporte:async(_url,opts)=>{assert.equal(opts.headers['Idempotency-Key'],'formandos/'+item.tentativa_id);if(response instanceof Error)throw response;return response}} }
}
test('rejeita acesso não autorizado e configuração incompleta',async()=>{
  const a=ambiente(new Response());assert.equal((await processarManutencao(request('errado'),a.deps)).status,401);assert.equal(a.chamadas.length,0)
  assert.equal((await processarManutencao(request(),{...a.deps,chave:undefined})).status,503)
})
test('aceitação registra o identificador recebido',async()=>{
  const a=ambiente(Response.json({data:[{id:'teste-provedor'}]}));const r=await processarManutencao(request(),a.deps)
  assert.equal(r.status,200);assert.deepEqual(a.chamadas[1].args,{p_id:item.id,p_estado:'aceito',p_provedor_id:'teste-provedor'})
})
test('rejeição e resultado incerto são registrados sem repetição',async()=>{
  for(const [response,estado] of [[new Response('',{status:400}),'rejeitado'],[new Error('offline'),'indeterminado'],[Response.json({data:[]}),'indeterminado']]){
    const a=ambiente(response);await processarManutencao(request(),a.deps);assert.equal(a.chamadas[1].args.p_estado,estado);assert.equal(a.chamadas.length,2)
  }
})
test('falhas do banco não são apresentadas como sucesso',async()=>{
  assert.equal((await processarManutencao(request(),ambiente(new Response(),{claimError:true}).deps)).status,503)
  assert.equal((await processarManutencao(request(),ambiente(Response.json({data:[{id:'x'}]}),{failFinish:true}).deps)).status,503)
  assert.equal((await processarManutencao(request(),ambiente(new Response(),{vazio:true}).deps)).status,200)
})
