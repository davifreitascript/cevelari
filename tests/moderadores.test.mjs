import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const sql=ler('supabase/production-staging/moderadores.sql')
test('hierarquia independente protege cargos, MFA e alvos',()=>{
 for(const t of ['moderadores','moderadores_auditoria','moderacao_advertencias'])assert.ok(sql.includes(t+' enable row level security'))
 assert.match(sql,/s\.aal::text='aal2'/)
 assert.match(sql,/p_ator<>p_alvo and not celevari_access_private\.equipe_ativa\(p_alvo\)/)
 assert.match(sql,/not celevari_access_private\.moderacao_alvo\(p_revisor,m\.usuario_id\)/)
 assert.doesNotMatch(sql,/insert into public\.administradores/i)
 assert.match(sql,/moderadores_alterar[\s\S]*public\.is_admin_mfa/)
})
test('rotas, selo e painel reduzido não exibem a administração',()=>{
 assert.match(ler('src/App.tsx'),/Route element=\{<ModeradorRoute\/>\}/)
 assert.match(ler('src/components/ModeradorRoute.tsx'),/!mfaVerificado/)
 assert.match(ler('src/components/SeloVerificado.tsx'),/nivel==='moderador'/)
 assert.match(ler('src/styles/selos-verificacao.css'),/cv-selo-moderador/)
 assert.doesNotMatch(ler('src/components/ModeradorSidebar.tsx'),/\/admin\//)
 assert.match(ler('src/pages/AdminModeracao.tsx'),/!moderador&&<form/)
 assert.match(ler('supabase/functions/upload-imagem-seguro/index.ts'),/moderacao_revisor_midia/)
})
