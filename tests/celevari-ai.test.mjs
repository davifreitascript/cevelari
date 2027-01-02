import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { prepararRequisicao, lerEventosSse, metrica, MODELO, MAX_SAIDA, LIMITE_BYTES } from '../supabase/functions/celevari-ai/core.ts'

const sql=readFileSync('supabase/production-staging/celevari_ai.sql','utf8')
const edge=readFileSync('supabase/functions/celevari-ai/index.ts','utf8')
const client=readFileSync('src/lib/celevariIa.ts','utf8')
const widget=readFileSync('src/components/CelevariAI.tsx','utf8')

test('modelo econômico, streaming, sem armazenamento de resposta no provedor nem ferramentas',()=>{
 const p=prepararRequisicao('Como funciona?',[], 'visitante')
 assert.equal(p.model,MODELO)
 assert.equal(p.max_output_tokens,MAX_SAIDA)
 assert.equal(p.store,false)
 assert.equal(p.stream,true)
 assert.equal(p.reasoning.effort,'none')
 assert.equal('tools' in p,false)
 assert.equal(p.input.at(-1).content,'Como funciona?')
 assert.match(p.instructions,/não pode executar ações/)
 assert.match(p.instructions,/Categoria autenticada: visitante/)
})
test('histórico limitado por bytes, preserva a pergunta atual e a ordem',()=>{
 const p=prepararRequisicao('atual',[{pergunta:'primeira',resposta:'r1'},{pergunta:'segunda',resposta:'r2'}],'formando')
 assert.deepEqual(p.input.map(i=>i.content),['primeira','r1','segunda','r2','atual'])
 const grande=prepararRequisicao('atual',Array.from({length:5},()=>({pergunta:'é'.repeat(1200),resposta:'🚀'.repeat(5000)})),'formando')
 assert.ok(new TextEncoder().encode(JSON.stringify(grande)).byteLength<=LIMITE_BYTES+512)
 assert.equal(grande.input.at(-1).content,'atual')
})
test('SSE lida com divisão de eventos, CRLF e UTF-8',async()=>{
 const raw=new TextEncoder().encode('data: {"type":"response.output_text.delta","delta":"Olá"}\r\n\r\ndata: {"type":"response.completed","response":{"usage":{"input_tokens":1000,"output_tokens":200}}}\n\n')
 const s=new ReadableStream({start(c){for(let i=0;i<raw.length;i+=3)c.enqueue(raw.slice(i,i+3));c.close()}})
 const events=[]
 for await(const e of lerEventosSse(s))events.push(e)
 assert.equal(events[0].delta,'Olá')
 assert.deepEqual(metrica(events[1]),{entrada:1000,saida:200})
 assert.equal(metrica({response:{usage:{input_tokens:-1,output_tokens:10}}}),null)
})
test('requisição exige sessão, ciência, limite atômico e chave somente no servidor',()=>{
 assert.match(edge,/cliente\.auth\.getUser\(token\)/)
 assert.match(edge,/cliente\.rpc\('celevari_ia_status'\)/)
 assert.match(edge,/dados\.consentimento!=='1'/)
 assert.match(edge,/Deno\.env\.get\('OPENAI_API_KEY'\)/)
 assert.doesNotMatch(client,/OPENAI_API_KEY|SERVICE_ROLE/)
 assert.match(edge,/servidor\.rpc\('celevari_ia_reservar'[\s\S]+fetch\('https:\/\/api\.openai\.com\/v1\/responses'/)
 assert.match(edge,/celevari_ia_finalizar/)
 assert.match(sql,/ativo boolean not null default false/)
 assert.match(sql,/where id for update/)
 assert.match(sql,/v_reserva constant integer:=2000/)
 assert.match(sql,/orcamento_microusd between 100000 and 1500000/)
 assert.match(sql,/from public,anon,authenticated;\ngrant usage on schema celevari_access_private to service_role/)
 assert.match(sql,/usuario_id=\(select auth\.uid\(\)\)/)
 assert.match(sql,/public\.is_admin_mfa\(\)/)
 assert.match(widget,/Não compartilhe dados sensíveis/)
 assert.match(widget,/TextoComLinks/)
 assert.doesNotMatch(widget,/dangerouslySetInnerHTML/)
})

test('diagnóstico tem autenticação administrativa, reserva protegida e ativação após validação',()=>{
 assert.match(edge,/dados\.acao==='testar'/)
 assert.match(edge,/status\.categoria!=='admin'/)
 assert.match(edge,/cliente\.rpc\('celevari_ia_admin_status'\)/)
 assert.match(edge,/celevari_ia_reservar_teste[\s\S]+max_output_tokens:32/)
 assert.match(sql,/validado_em is not null\) then raise exception 'IA_TESTE_OBRIGATORIO'/)
 assert.match(sql,/v_teste and p_concluido and v_custo is not null/)
 assert.match(sql,/revoke all on function celevari_access_private\.ia_reservar_teste\(uuid,uuid\),public\.celevari_ia_reservar_teste\(uuid,uuid\) from public,anon,authenticated/)
})
