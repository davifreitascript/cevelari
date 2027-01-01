import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {formatarEntradaCelevari} from '../src/lib/entradaCelevari.ts'
import {notificacaoSeguidor} from '../src/lib/centralNotificacoes.ts'
const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
test('mês real de entrada sem dia ou horário',()=>{
 assert.equal(formatarEntradaCelevari('2026-12'),'dezembro de 2026')
 assert.equal(formatarEntradaCelevari('2026-01'),'janeiro de 2026')
 assert.equal(formatarEntradaCelevari('2026-13'),'')
 assert.equal(formatarEntradaCelevari('2026-12-30'),'')
 assert.equal(formatarEntradaCelevari(null),'')
 const sql=ler('supabase/production-staging/perfis_formandos_entrada_notificacoes.sql')
 assert.match(sql,/to_char\(f\.created_at at time zone 'America\/Bahia','YYYY-MM'\)/)
 assert.match(sql,/f\.publicado or \(f\.auth_user_id=auth\.uid\(\)/)
})
test('novo seguidor deduplicado, restrito ao destinatário e sem identidade privada',()=>{
 const sql=ler('supabase/production-staging/perfis_formandos_entrada_notificacoes.sql')
 assert.match(sql,/unique\(formando_id,seguidor_id\)/)
 assert.match(sql,/on conflict\(formando_id,seguidor_id\) do nothing/)
 assert.match(sql,/after insert on celevari_access_private\.seguidores_formandos/)
 assert.match(sql,/where n\.formando_id=v_id/)
 assert.match(sql,/f\.publicado and f\.arquivado_em is null/)
 assert.match(sql,/revoke all on celevari_access_private\.notificacoes_seguidores from public,anon,authenticated/)
 const base={id:'evento',criado_em:'2026-12-30T12:00:00Z'}
 let privada=notificacaoSeguidor({...base,perfil_publico_id:null,nome:null,username:null})
 assert.equal(privada.destino,undefined)
 assert.match(privada.descricao,/Uma conta da Celevari/)
 let publica=notificacaoSeguidor({...base,perfil_publico_id:'perfil',nome:'Fulano',username:'fulano'})
 assert.equal(publica.destino,'/formandos/perfil')
 assert.match(publica.descricao,/@fulano/)
 assert.equal(publica.id,privada.id)
})
test('integração no sino existente, sem consulta para não formandos',()=>{
 const provider=ler('src/context/CentralNotificacoesProvider.tsx')
 assert.match(provider,/const social = formando &&/)
 assert.match(provider,/if \(social\) tarefas\.push\(supabase\.rpc\('notificacoes_social_unificadas'/)
 assert.match(ler('src/components/CentralNotificacoes.tsx'),/social: UserPlus/)
 assert.doesNotMatch(ler('src/pages/PerfilFormando.tsx'),/rpc\('perfil_entrada'/)
 assert.doesNotMatch(ler('src/pages/FormandoDashboard.tsx'),/rpc\('perfil_entrada'/)
})
