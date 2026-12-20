-- A remoção administrativa conserva vínculos financeiros e comprovantes.
alter table public.formandos add column if not exists arquivado_em timestamptz;
alter table public.formandos add constraint formandos_arquivado_sem_acesso
  check (arquivado_em is null or (publicado is false and auth_user_id is null));

create or replace function public.arquivar_formando(p_formando_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null or public.is_admin_mfa() is distinct from true then
    raise exception 'ACESSO_NEGADO' using errcode = '42501';
  end if;

  update public.formandos
     set arquivado_em = now(), publicado = false, auth_user_id = null
   where id = p_formando_id and arquivado_em is null;
  if not found then
    return false;
  end if;

  update public.presentes
     set ativo = false
   where formando_id = p_formando_id and ativo is true;

  return true;
end;
$$;

revoke all on function public.arquivar_formando(uuid) from public, anon, authenticated;
grant execute on function public.arquivar_formando(uuid) to authenticated;
notify pgrst, 'reload schema';
