import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const migration=readFileSync(new URL('../supabase/production-staging/formandos_gestao_sem_edicao.sql',import.meta.url),'utf8')

test('administração não recebe permissões de escrita em identidade, vínculo ou fotos',()=>{
  assert.match(migration,/revoke insert, update, delete on public.formandos from public,anon,authenticated/)
  assert.match(migration,/revoke update\(id,nome,curso,mensagem,foto_url,publicado,created_at,email,auth_user_id,arquivado_em\)/)
  assert.match(migration,/grant update\(publicado\) on public.formandos to authenticated/)
  assert.match(migration,/drop policy "Admin gerencia formandos"/)
  assert.match(migration,/for update to authenticated\s+using \(arquivado_em is null and \(select public.is_admin_mfa\(\)\)\)\s+with check \(arquivado_em is null and \(select public.is_admin_mfa\(\)\)\)/)
  assert.match(migration,/as restrictive for delete to anon,authenticated using \(bucket_id <> 'formandos'\)/)
  assert.doesNotMatch(migration,/alter table public\.perfis_formandos|revoke .*service_role|disable row level security/)
})

test('arquivamento mantém MFA, preservação de histórico e wrapper público invoker',()=>{
  assert.match(migration,/create function celevari_access_private.arquivar_formando\(p_formando_id uuid\)[\s\S]*?security definer set search_path=''[\s\S]*?auth.uid\(\) is null or public.is_admin_mfa\(\) is distinct from true/)
  assert.match(migration,/set arquivado_em=now\(\), publicado=false, auth_user_id=null\s+where id=p_formando_id and arquivado_em is null/)
  assert.match(migration,/update public.presentes set ativo=false\s+where formando_id=p_formando_id and ativo is true/)
  assert.match(migration,/create or replace function public.arquivar_formando[\s\S]*?security invoker/)
  assert.match(migration,/revoke all on function public.arquivar_formando\(uuid\) from public,anon,authenticated/)
  assert.doesNotMatch(migration,/delete from public.formandos/)
})

test('a chave do cadastro existente não é substituída nem renumerada',()=>{
  assert.match(migration,/if new.id is distinct from old.id then/)
  assert.match(migration,/create trigger formando_id_imutavel before update of id on public.formandos/)
  assert.doesNotMatch(migration,/add column|update public.formandos\s+set id|drop constraint/)
})
