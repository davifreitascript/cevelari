-- Aplicar somente após autorização. Preserva a RPC antiga, dados e permissões de escrita.
begin;
create function celevari_access_private.moderadores_perfis_listar()
returns table(email text, ativo boolean, alterado_em timestamptz, perfil_id uuid, nome text, username text, avatar_path text, publicado boolean)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then
  raise exception 'ACESSO_NEGADO' using errcode='42501';
 end if;
 return query
 select u.email::text,m.ativo,m.alterado_em,p.id,p.nome,p.username,p.avatar_path,coalesce(p.publicado,false)
 from celevari_access_private.moderadores m
 join auth.users u on u.id=m.user_id
 left join celevari_access_private.perfis_admin p on p.user_id=m.user_id and m.ativo
  and celevari_access_private.moderador_ativo(m.user_id)
 order by m.ativo desc,m.alterado_em desc,u.email limit 100;
end
$$;
create function public.moderadores_perfis_listar()
returns table(email text, ativo boolean, alterado_em timestamptz, perfil_id uuid, nome text, username text, avatar_path text, publicado boolean)
language sql stable security invoker set search_path='' as $$
 select * from celevari_access_private.moderadores_perfis_listar()
$$;
revoke all on function celevari_access_private.moderadores_perfis_listar(),public.moderadores_perfis_listar() from public,anon,authenticated;
grant execute on function celevari_access_private.moderadores_perfis_listar(),public.moderadores_perfis_listar() to authenticated;

-- Mantém os acessos existentes e acrescenta somente o avatar oficial de moderador ativo
-- para um administrador com MFA. Não dá acesso a capas privadas, uploads anteriores ou quarentena.
create or replace function celevari_access_private.admin_midia_leitura(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and celevari_access_private.acesso_site() and exists(
  select 1 from celevari_access_private.perfis_admin p where celevari_access_private.equipe_ativa(p.user_id) and (
    (p.publicado and (p.avatar_path=p_path or p.capa_path=p_path)) or
    (p.user_id=auth.uid() and celevari_access_private.equipe_mfa() and p_path like p.id::text||'/%') or
    (public.is_admin_mfa() and celevari_access_private.moderador_ativo(p.user_id) and p.avatar_path=p_path)
  )
 )
$$;
commit;
