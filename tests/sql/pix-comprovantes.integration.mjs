// Run with PGLITE_MODULE pointing at the pinned package's index.js; no production connection.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const {PGlite}=await import(process.env.PGLITE_MODULE ? pathToFileURL(process.env.PGLITE_MODULE).href : '@electric-sql/pglite')
const db=new PGlite()
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const migration=name=>read('../../supabase/migrations/'+name)
function fn(src,name){
 const re=new RegExp('CREATE (?:OR REPLACE )?FUNCTION public\\.'+name+'\\([\\s\\S]*?\\$function\\$[\\s\\S]*?\\$function\\$\\s*;','i')
 const found=src.match(re)
 if(!found)throw new Error('Missing '+name)
 return found[0]
}
const q=async(sql,params=[]) => (await db.query(sql,params)).rows
const s=async(sql,params=[]) => Object.values((await q(sql,params))[0])[0]
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const hash=c=>c.repeat(64)
const p1=id(10),p2=id(11),f1=id(20),f2=id(21),a=id(30),u1=id(31),u2=id(32),sa=id(40),s1=id(41),s2=id(42),key=id(50)
const d1=id(100),d2=id(101),d3=id(102),d4=id(103)
let passed=0
function ok(label){console.log('OK '+label);passed++}
try{
 await db.exec(read('./pix-comprovantes-fixture.sql'))
 const reforco=migration('20261222160225_reforcar_autorizacao_administrativa_e_chaves_pix.sql')
 const original=migration('20261221153947_pix_confirmacao_assistida.sql')
 await db.exec(fn(reforco,'is_admin')+fn(reforco,'is_admin_mfa')+
  fn(migration('20261222160140_reforcar_sessao_e_formando_ativo.sql'),'pix_direto_meu_formando')+
  fn(original,'pix_direto_status_exibicao')+fn(original,'listar_meus_pix_diretos')+fn(original,'pix_direto_total'))
 for(const name of ['20261222173633_estrutura_privada_comprovantes_pix.sql','20261222173722_rpc_recebimento_comprovantes_pix.sql','20261222173916_criar_bucket_privado_comprovantes_pix.sql','20261222174109_decisao_administrativa_comprovante_pix.sql','20261222174159_listar_comprovantes_central_admin.sql','20261222174332_notificacoes_admin_comprovantes_pix.sql','20261222175315_bloquear_confirmacoes_pix_legadas.sql','20261226170000_recaso_comprovantes_pix.sql'])await db.exec(migration(name))
 ok('migrações do fluxo executadas no motor PostgreSQL isolado')
 await q('insert into public.formandos values($1,$2,null,true),($3,$4,null,true)',[f1,u1,f2,u2])
 await q('insert into public.presentes values($1,true),($2,true)',[p1,p2])
 await q('insert into public.administradores values($1)',[a])
 await q("insert into auth.sessions values($1,$2,'aal2',null),($3,$4,'aal2',null),($5,$6,'aal2',null)",[sa,a,s1,u1,s2,u2])
 await q("insert into public.config_pix_direto values(true,'producao')")
 await q("insert into public.adesoes_pix_direto values($1,true,$3,now()),($2,true,$3,now())",[f1,f2,key])
 for(const [d,p,f,h,age] of [[d1,p1,f1,'a','49 hours'],[d2,p2,f2,'b','1 hour'],[d3,p1,f1,'c','1 hour'],[d4,p1,f1,'d','1 hour']]){
   await q("insert into public.contribuicoes_pix_direto(id,presente_id,formando_id,presente_titulo,formando_nome,nome_contribuinte,valor_centavos,ambiente,txid,recuperacao_hash,chave_id,chave_atualizada_em,chave_snapshot,titular_snapshot,cidade_snapshot,criado_em) values($1,$2,$3,'presente','formando','visitante',1000,'producao',$4,$5,$6,(select chave_atualizada_em from public.adesoes_pix_direto where formando_id=$3),'chave-ficticia','TITULAR TESTE','SALVADOR',now()-$7::interval)",[d,p,f,d.slice(-12),hash(h),key,age])
 }
 const status=(d,h)=>s('select public.pix_direto_consultar_interno($1,$2)',[d,hash(h)])
 const reserve=(d,h)=>s('select public.reservar_envio_comprovante_pix($1,$2)',[d,hash(h)])
 const registrar=async(d,h,sha)=>{
   const path=d+'/'+hash(sha)+'.pdf'
   await q("insert into storage.objects values('pix-comprovantes',$1) on conflict do nothing",[path])
   return s("select public.registrar_comprovante_pix($1,$2,$3,$4,'application/pdf',100)",[d,hash(h),path,hash(sha)])
 }
 const actor=async(uid,sid,aal='aal2')=>{
   await db.exec('reset role')
   await q("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:uid,session_id:sid,aal})])
   await db.exec('set role authenticated')
 }
 const decisao=(r,aprovar,ref,motivo)=>s('select public.decidir_comprovante_pix($1,$2,$3,$4)',[r,aprovar,ref,motivo])
 assert.equal((await status(d1,'a')).status,'prazo_encerrado');assert.equal((await status(d1,'a')).chave,null)
 assert.equal(await status(d1,'b'),null)
 assert.equal(await reserve(d1,'b'),'indisponivel');assert.equal(await reserve(d1,'a'),'ok')
 const r1=await registrar(d1,'a','e');assert.equal(await registrar(d1,'a','e'),r1)
 assert.equal((await status(d1,'a')).comprovante_status,'pendente')
 assert.equal(await reserve(d1,'a'),'registrado')
 assert.equal(Number(await s("select public.pix_direto_total($1,'producao')",[p1])),0)
 ok('QR expirado recuperável, token errado bloqueado, upload idempotente e valor não contabilizado')
 const r2=await registrar(d2,'b','f')
 assert.equal((await status(d2,'b')).chave,null)
 await actor(u1,s1)
 await assert.rejects(decisao(r1,true,'E'+'1'.repeat(31),null),/ACESSO_NEGADO/)
 await assert.rejects(s("select public.listar_comprovantes_pix_admin(0,'todos')"),/ACESSO_NEGADO/)
 assert.equal(Number(await s("select count(*) from storage.objects where bucket_id='pix-comprovantes'")),0)
 assert.equal((await s('select public.notificacoes_pix_formando_confirmados()')).length,0)
 await actor(a,sa,'aal1')
 await assert.rejects(decisao(r1,true,'E'+'1'.repeat(31),null),/ACESSO_NEGADO/)
 assert.equal(Number(await s("select count(*) from storage.objects where bucket_id='pix-comprovantes'")),0)
 await actor(a,sa)
 assert.equal(Number(await s("select count(*) from storage.objects where bucket_id='pix-comprovantes'")),2)
 await assert.rejects(decisao(r1,true,'errado',null),/PIX_REFERENCIA_INVALIDA/)
 await assert.rejects(decisao(r1,false,null,null),/MOTIVO_OBRIGATORIO/)
 assert.equal(await decisao(r1,false,null,'Comprovante ilegível'),true)
 await db.exec('reset role')
 assert.equal((await status(d1,'a')).comprovante_status,'rejeitado')
 assert.equal(await reserve(d1,'a'),'ok')
 const r3=await registrar(d1,'a','9')
 ok('admin MFA exclusivo, comprovante privado, rejeição e reenvio')
 await actor(a,sa)
 assert.equal(await decisao(r3,true,'E'+'1'.repeat(31),null),true)
 await assert.rejects(decisao(r3,true,'E'+'2'.repeat(31),null),/PIX_INDISPONIVEL/)
 await assert.rejects(decisao(r2,true,'E'+'1'.repeat(31),null),/duplicate key/)
 await db.exec('reset role')
 assert.equal(Number(await s("select public.pix_direto_total($1,'producao')",[p1])),10)
 assert.equal((await status(d1,'a')).comprovante_status,'aprovado')
 assert.equal((await status(d2,'b')).comprovante_status,'pendente')
 await actor(u1,s1)
 assert.deepEqual((await s('select public.notificacoes_pix_formando_confirmados()')).map(r=>r.id),[d1])
 await actor(u2,s2)
 assert.equal((await s('select public.notificacoes_pix_formando_confirmados()')).length,0)
 await db.exec('reset role')
 ok('aprovação única, referência bancária duplicada bloqueada e notificações isoladas entre dois formandos')
 for(let i=0;i<8;i++)assert.equal(await reserve(d3,'c'),'ok')
 assert.equal(await reserve(d3,'c'),'limite')
 await q('insert into public.pix_direto_revisoes values($1)',[d4])
 assert.equal(await reserve(d4,'d'),'indisponivel')
 await assert.rejects(registrar(d4,'d','8'),/PIX_INDISPONIVEL/)
 assert.equal(await s("select has_function_privilege('authenticated','public.confirmar_pix_direto_assistido(uuid,boolean)','execute')"),false)
 assert.equal(await s("select has_function_privilege('authenticated','public.registrar_comprovante_pix(uuid,text,text,text,text,integer)','execute')"),false)
 assert.equal(await s("select has_function_privilege('anon','public.decidir_comprovante_pix(uuid,boolean,text,text)','execute')"),false)
 ok('limite por contribuição, cancelamento, privilégios e RPCs legadas')
 console.log(passed+' grupos SQL aprovados (fixture isolada; Auth/Storage/Cron simulados)')
}finally{await db.close()}
