import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const provider=ler('src/context/AvatarContaProvider.tsx')
const sql=ler('supabase/production-staging/avatar_oficial_unificado.sql')
const edge=ler('supabase/functions/upload-imagem-seguro/index.ts')
test('conta e sessão isolam estado; consumidores não consultam Google nem fazem fallback externo',()=>{
 assert.match(provider,/identificarSessao\(session\)/)
 assert.match(provider,/cache\.current\?\.chave!==chave\)cache\.current=null/)
 assert.match(provider,/if\(!ativo\)return/)
 assert.match(provider,/anterior\.expira>Date\.now\(\)\+60000/)
 assert.doesNotMatch(provider,/localStorage|sessionStorage|user_metadata/)
 for(const p of ['Header','PainelSidebar','CartaoPerfilFormando','EditorPerfilFormando','SocialFormando']){
   const source=ler('src/components/'+(p==='Header'?'AvatarContaHeader':p)+'.tsx')
   assert.match(source,/useAvatarConta/)
   assert.doesNotMatch(source,/avatar_url|\.picture/)
 }
 assert.match(ler('src/components/EditorPerfilFormando.tsx'),/conta\.atualizar\(\{perfilId:formando\.id,path:data\.perfil\.avatar_path/)
})
test('importação somente no cadastro original, reserva consumida e nenhuma permissão pública',()=>{
 assert.match(sql,/after insert on auth\.users/)
 assert.doesNotMatch(sql,/after update on auth\.users/)
 assert.match(sql,/raw_app_meta_data->>'provider'/)
 assert.match(sql,/reservado_em is null for update/)
 assert.match(sql,/url_inicial=null,reservado_em=now\(\)/)
 assert.match(sql,/enable row level security/)
 assert.match(sql,/from public,anon,authenticated,service_role/)
 assert.match(sql,/grant execute on function public\.avatar_google_reservar[\s\S]*to service_role/)
 assert.match(sql,/security invoker/)
})
test('importação passa pelo mesmo MFA, validação de bytes, limite e quarentena; sem redirects',()=>{
 assert.match(edge,/rpc\("is_formando_mfa"\)/)
 assert.match(edge,/rpc\("equipe_mfa"\)/)
 assert.match(edge,/rpc\("avatar_google_reservar"/)
 assert.match(edge,/redirect:"error",signal:AbortSignal\.timeout\(8000\)/)
 assert.match(edge,/size>5242880/)
 assert.match(edge,/if\(!valid\)return reply/)
 assert.match(edge,/storage\.from\("moderacao-perfis"\)\.upload/)
 assert.match(edge,/rpc\("avatar_google_registrar"/)
 assert.match(sql,/old\.estado<>'pendente' or new\.estado<>'aprovada'/)
 assert.match(sql,/m\.id<>new\.id/)
 assert.match(sql,/where public\.perfis_formandos\.avatar_path is null/)
})
