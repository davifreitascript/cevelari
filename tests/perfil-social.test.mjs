import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { filtrarFormandos } from '../src/lib/diretorioFormandos.ts'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const sql=ler('supabase/production-staging/perfis_formandos_social.sql')
test('relacionamentos não expõem IDs de autenticação; unicidade e autoseguimento',()=>{
 assert.match(sql,/primary key\(seguidor_id,formando_id\)/)
 assert.match(sql,/enable row level security/)
 assert.match(sql,/revoke all on celevari_access_private\.seguidores_formandos from public,anon,authenticated/)
 assert.match(sql,/on conflict do nothing/)
 assert.match(sql,/SOCIAL_AUTO_SEGUIR/)
 assert.match(sql,/delete from celevari_access_private\.seguidores_formandos where seguidor_id=v_user/)
 assert.match(sql,/SOCIAL_ACESSO_NEGADO/)
 assert.match(sql,/f\.publicado and f\.arquivado_em is null/)
 const lista=sql.split('with candidatos as (')[1].split('), lote as')[0]
 assert.doesNotMatch(lista.split('from public.formandos')[0],/auth_user_id|email|nascimento|seguidor_id/)
 assert.match(sql,/v_visitantes:=greatest/)
})
test('username exclusivo, perfil salvo de forma atômica, busca por @',()=>{
 assert.match(sql,/create unique index perfis_formandos_username_unico/)
 assert.match(sql,/USERNAME_INDISPONIVEL/)
 assert.match(sql,/celevari_access_private\.salvar_meu_perfil\(p_nome,p_nascimento/)
 assert.match(ler('src/components/EditorPerfilFormando.tsx'),/rpc\('salvar_perfil_social_v2'/)
 assert.deepEqual(filtrarFormandos([{nome:'Pessoa',curso:'Curso',username:'pessoa_1'}],'@PESSOA_1').length,1)
})
test('botão e contadores, lista paginada e visitante sem identidade pública',()=>{
 const social=ler('src/components/SocialFormando.tsx')
 assert.match(social,/resumo\.eu_sigo\?'Seguindo':'Seguir'/)
 assert.match(social,/p_seguir:!resumo\.eu_sigo/)
 assert.match(social,/p_offset:pagina\*20/)
 assert.match(social,/A identidade dessas contas permanece privada/)
 assert.match(ler('src/pages/ContaVisitante.tsx'),/SocialFormando formandoId=\{null\}/)
})
