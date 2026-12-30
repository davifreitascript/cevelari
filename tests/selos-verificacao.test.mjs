import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const sql=ler('supabase/production-staging/selos_verificacao.sql')
test('selo vem do estado persistente de MFA e função administrativa; não da sessão ou metadados',()=>{
 assert.match(sql,/m\.status='verified'/)
 assert.match(sql,/public\.administradores/)
 assert.match(sql,/then 'bronze'/)
 assert.doesNotMatch(sql,/then '(prata|ouro)'|user_metadata|auth\.jwt\(/)
 assert.match(sql,/revoke all on function celevari_access_private\.nivel_verificacao\(uuid\) from public,anon,authenticated/)
 assert.match(sql,/acesso_site\(\)/)
 assert.match(sql,/perfis_sociais_publicados/)
 assert.match(sql,/cardinality\(p_ids\)>200/)
 assert.match(sql,/returns table\(perfil_id uuid,nivel text\)/)
})
test('visual por nível, equipe sem rótulo visível e consulta em lotes',()=>{
 const selo=ler('src/components/SeloVerificado.tsx')
 assert.match(selo,/BadgeCheck,ShieldCheck/)
 assert.match(selo,/if\(!nivel\)return null/)
 assert.match(ler('src/hooks/useSelosVerificados.ts'),/inicio\+=200/)
 for(const path of ['src/components/CartaoPerfilFormando.tsx','src/pages/Formandos.tsx','src/pages/Equipe.tsx','src/components/SocialFormando.tsx','src/pages/ContaVisitante.tsx']){
  assert.match(ler(path),/<SeloVerificado nivel=/)
 }
 assert.doesNotMatch(ler('src/pages/Equipe.tsx'),/> Administrador</)
})
