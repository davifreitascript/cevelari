import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8')
const migration = read('supabase/migrations/20261222235900_pix2_aceite_legal_14.sql')
const edge = read('supabase/functions/pix-direto/index.ts')
const legal = read('supabase/functions/_shared/legal.ts')
const frontend = read('src/lib/legal.ts')
test('versoes frontend e edge sincronizadas',()=>{
  assert.match(frontend,/VERSAO_LEGAL = '1\.4'/)
  assert.match(legal,/VERSAO_LEGAL = '1\.4'/)
})
test('validacao estrita de novos aceites',()=>{
  const validate = new Function(legal.replace(/export /g,'').replace(/: unknown/g,'').replace(/\): boolean/g,')')+'\nreturn aceiteValido;')()
  for(const [a,b,c,expected] of [['1.4','1.4',true,true],['1.3','1.3',true,false],['1.4','1.3',true,false],['1.3','1.4',true,false],['1.4','1.4',false,false],['1.4','1.4','true',false],[null,'1.4',true,false],['1.4',null,true,false]]) assert.equal(validate(a,b,c),expected)
})
test('consulta nao exige novo aceite e usa token',()=>{
  assert.match(edge,/if \(criando\) \{\s*if \(!aceiteValido/)
  assert.equal((edge.match(/!aceiteValido\(/g)||[]).length,1)
  assert.match(edge,/: await admin\.rpc\('pix_direto_consultar_interno', \{ p_id:id, p_token_hash:hash \}\)/)
})
test('migracao preserva historico e impede reuso com aceite diferente',()=>{
  assert.doesNotMatch(migration,/\b(?:DELETE|DROP|TRUNCATE|UPDATE)\s/i)
  assert.match(migration,/AND termos_versao=p_termos AND privacidade_versao=p_privacidade/)
  assert.match(migration,/PIX_TENTATIVA_INDISPONIVEL/)
  assert.match(migration,/ON CONFLICT DO NOTHING/)
  assert.match(migration,/pg_advisory_xact_lock/)
  assert.match(migration,/RETURN public\.pix_direto_consultar_interno/)
})
