import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const sql=readFileSync(new URL('../supabase/migrations/20261222184251_pix2_conciliacao_privada.sql',import.meta.url),'utf8')
const tables=['conexoes_bancarias','eventos_bancarios','creditos_bancarios','devolucoes_bancarias','conciliacoes','auditoria']
test('six private tables have RLS and no grants to application roles',()=>{
  for(const table of tables){
    assert.ok(sql.includes('create table celevari_private.pix2_'+table))
    assert.ok(sql.includes('alter table celevari_private.pix2_'+table+' enable row level security'))
  }
  assert.match(sql,/revoke all on celevari_private.pix2_conexoes_bancarias,[\s\S]*?from public,anon,authenticated,service_role;/)
  assert.doesNotMatch(sql,/grant\s+(execute|select|insert|update|all)/i)
})
test('event, bank credit and refund identifiers are unique in their namespaces',()=>{
  assert.match(sql,/unique\(conexao_id,evento_externo_id\)/)
  assert.match(sql,/unique\(ambiente,end_to_end_id\)/)
  assert.match(sql,/unique\(ambiente,referencia_devolucao\)/)
  assert.match(sql,/foreign key\(conexao_id,ambiente,conta_ref_hash\)/)
})
test('evaluation is read-only and distinguishes notifications from bank query',()=>{
  const evaluator=sql.split('create function celevari_private.pix2_avaliar_credito')[1]
  assert.match(evaluator,/language sql stable/)
  assert.match(evaluator,/e.tipo='consulta'/)
  assert.match(evaluator,/s.legado is false/)
  assert.match(evaluator,/pix2_integridade_valida\(d\)/)
  assert.doesNotMatch(sql,/update public\.contribuicoes_pix_direto|insert into public\.contribuicoes_pix_direto|create function public\./i)
})
test('all five financial evidence and audit ledgers are append-only',()=>{
  for(const table of tables.slice(1)){
    assert.ok(sql.includes('before update or delete on celevari_private.pix2_'+table))
  }
  assert.match(sql,/old.estado='revogada'/)
  assert.match(sql,/else 'candidato'/)
})
