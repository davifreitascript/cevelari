-- Selos derivados exclusivamente da conta e da função administrativa no servidor.
begin;
create function celevari_access_private.nivel_verificacao(p_user uuid)
returns text language sql stable security definer set search_path='' as $$
 select case
  when p_user is null then null
  when exists(select 1 from public.administradores a where a.user_id=p_user) then 'equipe'
  when exists(select 1 from auth.mfa_factors m where m.user_id=p_user and m.status='verified') then 'bronze'
  else null end
$$;
revoke all on function celevari_access_private.nivel_verificacao(uuid) from public,anon,authenticated;

-- Somente perfis visíveis (ou o próprio, com autorização apropriada).
-- Nunca devolve identificadores de autenticação, fatores, e-mails ou telefones.
create function celevari_access_private.selos_perfis(p_ids uuid[],p_proprio boolean)
returns table(perfil_id uuid,nivel text)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then
  raise exception 'SELO_ACESSO_NEGADO' using errcode='42501';
 end if;
 if p_ids is null or cardinality(p_ids)>200 or p_proprio is null then
  raise exception 'SELO_PEDIDO_INVALIDO' using errcode='22023';
 end if;
 return query
 with permitidos as (
  select p.id,p.user_id from celevari_access_private.perfis_sociais_publicados p where p.id=any(p_ids)
  union
  select f.id,f.auth_user_id from public.formandos f where f.id=any(p_ids) and f.auth_user_id=auth.uid() and f.arquivado_em is null and public.is_formando_mfa()
  union
  select a.id,a.user_id from celevari_access_private.perfis_admin a where a.id=any(p_ids) and a.user_id=auth.uid() and public.is_admin_mfa()
 ), resultados as (
  select p.id,celevari_access_private.nivel_verificacao(p.user_id) selo from permitidos p
  union all select null::uuid,celevari_access_private.nivel_verificacao(auth.uid()) where p_proprio
 )
 select r.id,r.selo from resultados r where r.selo is not null;
end;
$$;
create function public.selos_perfis(p_ids uuid[],p_proprio boolean default false)
returns table(perfil_id uuid,nivel text) language sql stable security invoker set search_path='' as $$
 select * from celevari_access_private.selos_perfis(p_ids,p_proprio)
$$;
revoke all on function celevari_access_private.selos_perfis(uuid[],boolean),public.selos_perfis(uuid[],boolean) from public,anon,authenticated;
grant execute on function celevari_access_private.selos_perfis(uuid[],boolean),public.selos_perfis(uuid[],boolean) to authenticated;
commit;
