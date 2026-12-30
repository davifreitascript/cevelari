import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const sql=readFileSync(new URL('../supabase/production-staging/perfis_formandos_identidade.sql',import.meta.url),'utf8')
const lib=readFileSync(new URL('../src/lib/perfilFormando.ts',import.meta.url),'utf8')
const editor=readFileSync(new URL('../src/components/EditorPerfilFormando.tsx',import.meta.url),'utf8')
test('nome protegido contra escrita direta e mudança antes de 14 dias',()=>{
 assert.match(sql,/revoke insert, update on public\.perfis_formandos from public, anon, authenticated/)
 assert.match(sql,/for update;/)
 assert.match(sql,/interval '336 hours'/)
 assert.match(sql,/v_nome is distinct from v_nome_anterior/)
 assert.match(editor,/readOnly=\{nomeBloqueado\}/)
})
test('nascimento separado, consultado somente pelo proprietário e fora da listagem pública',()=>{
 assert.match(sql,/alter table public\.perfis_formandos_privados enable row level security/)
 assert.match(sql,/formando_id = \(select public\.meu_formando_id\(\)\)/)
 assert.match(sql,/revoke all on public\.perfis_formandos_privados from public,anon,authenticated/)
 assert.doesNotMatch(sql.split('create or replace function public.listar_formandos_publicos')[1],/nascimento/)
 assert.doesNotMatch(lib.match(/export const camposPerfil[^\n]+/)?.[0]??'',/nascimento/)
 assert.match(editor,/Só você/)
})
