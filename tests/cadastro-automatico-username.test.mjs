import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { estadoUsername, usernameBloqueado } from '../src/lib/usernameDisponibilidade.ts'

const sql = readFileSync('supabase/production-staging/cadastro_automatico_username.sql','utf8')
const tela = readFileSync('src/pages/CadastroPublico.tsx','utf8')
const editor = readFileSync('src/components/EditorPerfilFormando.tsx','utf8')
const hook = readFileSync('src/hooks/useUsernameDisponibilidade.ts','utf8')
const css = readFileSync('src/styles/perfil-formando.css','utf8')

test('cadastro de formando é automático e transacional, sem conceder papel à equipe', () => {
  assert.match(sql,/exists\(select 1 from public\.administradores a where a\.user_id=v_uid\)/)
  assert.match(sql,/celevari_access_private\.moderador_ativo\(v_uid\)/)
  assert.match(sql,/celevari_access_private\.conta_verificada\(\)/)
  assert.match(sql,/pix091_validar_aceite\(p_termos,p_privacidade,p_aceite\)/)
  assert.match(sql,/s\.status='recusado' then return 'recusado'/)
  assert.match(sql,/r\.status in \('aguardando_confirmacao','pendente'\)/)
  assert.match(sql,/insert into public\.formandos\(nome,curso,email,auth_user_id,publicado\)[\s\S]*?v_uid,false\)/)
  assert.match(sql,/insert into public\.aceites_legais_formandos/)
  assert.match(sql,/status='aprovado',decidido_em=now\(\),decidido_por=null,formando_id=v_formando/)
  assert.match(tela,/Concluir cadastro/)
  assert.match(tela,/href="\/formando\/painel"/)
  assert.doesNotMatch(tela,/Requer aprovação administrativa|Solicitar aprovação|Aguardando aprovação/)
  assert.match(tela,/isAdmin \|\| isModerador \|\| isFormando/)
})

test('estado do username considera apenas a consulta da identidade e valor atuais', () => {
  assert.equal(estadoUsername('','','p',null),'vazio')
  assert.equal(estadoUsername('meu_nome','meu_nome','p',null),'atual')
  assert.equal(estadoUsername('ab','','p',null),'invalido')
  const result = {perfilId:'p',username:'nome_livre',estado:'disponivel'}
  assert.equal(estadoUsername('nome_livre','','p',result),'disponivel')
  assert.equal(estadoUsername('nome_novo','','p',result),'consultando')
  assert.equal(estadoUsername('nome_livre','','outro',result),'consultando')
  assert.equal(estadoUsername('nome_livre','','p',{...result,estado:'indisponivel'}),'indisponivel')
  assert.equal(estadoUsername('nome_livre','','p',{...result,estado:'erro'}),'erro')
  for(const state of ['invalido','indisponivel','consultando']) assert.equal(usernameBloqueado(state),true)
  for(const state of ['vazio','atual','disponivel','erro']) assert.equal(usernameBloqueado(state),false)
})

test('consulta tem debounce, cancela respostas antigas, mantém validação final no servidor e animação acessível', () => {
  assert.match(hook,/}, 350\)/)
  assert.match(hook,/vigente = false; window\.clearTimeout\(timer\); controller\.abort\(\)/)
  assert.match(hook,/if \(!vigente\) return/)
  assert.match(editor,/perfil_salvar_v3/)
  assert.match(editor,/USERNAME_INDISPONIVEL.*disponibilidade\.indisponivel/)
  assert.match(editor,/aria-live="polite"/)
  assert.match(css,/prefers-reduced-motion:no-preference[\s\S]*cf-username-in/)
  assert.match(sql,/perfil_complementos_titular\(v_id,p_equipe\)/)
  assert.match(sql,/public\.perfis_formandos p join public\.formandos f/)
  assert.match(sql,/celevari_access_private\.perfis_admin a/)
  assert.match(sql,/moderacao_texto\(v_username,true\)/)
  assert.match(sql,/revoke all on function public\.perfil_username_disponibilidade\(text,boolean\) from public,anon,authenticated/)
})
