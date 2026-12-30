import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {notificacaoSeguidor} from '../src/lib/centralNotificacoes.ts'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const sql=ler('supabase/production-staging/perfis_administradores.sql')
test('perfil independente e privado por padrão',()=>{
 assert.match(sql,/publicado boolean not null default false/i)
 assert.match(sql,/is_admin_mfa\(\)/)
 assert.match(sql,/pg_advisory_xact_lock/)
 assert.doesNotMatch(sql,/insert into public\.formandos\s*\(/i)
 const publico=ler('src/pages/PerfilAdmin.tsx')
 assert.match(publico,/admin_perfil_publico/)
 assert.match(publico,/permitirSeguir/)
 assert.doesNotMatch(publico,/privado|presentes/i)
})
test('equipe tem selo e mídia segregada',()=>{
 assert.match(ler('src/components/CartaoPerfilFormando.tsx'),/ShieldCheck/)
 assert.match(ler('src/lib/perfilFormando.ts'),/perfis-administradores/)
 assert.match(ler('supabase/functions/upload-imagem-seguro/index.ts'),/meu_perfil_admin_id/)
 assert.match(ler('src/App.tsx'),/path="\/admin\/perfil"/)
 assert.match(ler('src/pages/Equipe.tsx'),/admin_perfis_publicos/)
 const evento=notificacaoSeguidor({id:'x',criado_em:'2026-12-30T00:00:00Z',perfil_publico_id:'perfil',nome:'Equipe',username:'equipe',tipo:'administrador'})
 assert.equal(evento.destino,'/equipe/perfil')
})
