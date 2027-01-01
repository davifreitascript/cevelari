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
 assert.match(editor,/p_nascimento:privado.nascimento\?\?null/)
 assert.doesNotMatch(editor,/detalhePrivado=|cf-nascimento|setNascimento/)
 assert.doesNotMatch(editor,/Só você/)
})

test('perfil neutro e controles de mídia somente sobre as imagens',()=>{
 const card=readFileSync(new URL('../src/components/CartaoPerfilFormando.tsx',import.meta.url),'utf8')
 const css=readFileSync(new URL('../src/styles/perfil-formando.css',import.meta.url),'utf8')
 assert.doesNotMatch(editor,/coresPerfil|cf-avatar-acoes|Cor de destaque|Restaurar foto original/)
 assert.doesNotMatch(card,/corPerfil|linear-gradient/)
 assert.match(css,/\.cf-capa,\.cf-avatar,\.cf-editor-capa,\.cf-editor-avatar \{ background-color:#f3f0ea; \}/)
 assert.match(card,/nome\.charAt\(0\)\.toUpperCase\(\)/)
 assert.doesNotMatch(editor,/<Cake/)
 assert.match(editor,/aria-label="Escolher foto de perfil"/)
 assert.match(editor,/aria-label="Ajustar capa"/)
 assert.match(editor,/aria-label="Remover capa"/)
})
