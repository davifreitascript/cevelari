import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const sql=ler('supabase/production-staging/perfil_visual_limpo.sql')
test('resposta pública não inclui links, interesses ou frase e mantém autorização',()=>{
 const retorno=sql.split('if p_proprio then return d;end if;')[1]
 assert.ok(retorno)
 assert.match(retorno,/jsonb_build_object\('moldura'/)
 assert.match(retorno,/mostrar_detalhes.*cargo.*instituicao/)
 assert.doesNotMatch(retorno,/interesses|frase|instagram|linkedin|github|portfolio|mostrar_links/)
 assert.match(sql,/auth.uid\(\) is null/)
 assert.match(sql,/perfil_complementos_titular\(p_id,p_equipe\)/)
 assert.match(sql,/a.publicado and celevari_access_private.equipe_ativa/)
 assert.match(sql,/f.publicado and f.arquivado_em is null/)
 assert.doesNotMatch(sql,/\b(delete from|update|truncate|drop)\b/i)
})
test('controles removidos não voltam ao editor e a data histórica é preservada',()=>{
 const editor=ler('src/components/EditorPerfilFormando.tsx')
 assert.match(editor,/p_nascimento:privado.nascimento\?\?null/)
 assert.doesNotMatch(editor,/Data de nascimento|Remover data|Acessar perfil público|Frase de destaque|Interesses e habilidades/)
 assert.match(editor,/role="switch"/)
 assert.match(editor,/data-aba=\{aba\}/)
 const css=ler('src/styles/perfil-formando.css')
 assert.match(css,/cf-editor-abas\[data-aba="privacidade"\]::before.*translateX/)
 assert.doesNotMatch(css,/cf-moldura-amostra/)
 assert.match(css,/cf-avatar \{[^}]*border:2px solid/)
 assert.match(css,/prefers-reduced-motion:no-preference/)
 const social=ler('src/styles/perfil-social.css')
 assert.match(social,/cf-social-contador:hover.*background:transparent.*text-decoration:none/)
})
