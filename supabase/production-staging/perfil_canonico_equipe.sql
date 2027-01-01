-- A função de equipe não cria uma segunda identidade social.
-- O cadastro de formando e as referências de presentes/Pix permanecem intactos.
create or replace view celevari_access_private.perfis_sociais_publicados with (security_invoker=true) as
 select f.id,f.auth_user_id user_id,'formando'::text tipo,coalesce(p.nome_exibicao,f.nome)::text nome,f.curso::text curso,f.foto_url::text foto_url,p.avatar_path,p.username
 from public.formandos f left join public.perfis_formandos p on p.formando_id=f.id
 where f.publicado and f.arquivado_em is null and not celevari_access_private.equipe_ativa(f.auth_user_id)
 union all
 select a.id,a.user_id,'administrador'::text,a.nome,(case when celevari_access_private.moderador_ativo(a.user_id) then 'Moderador' else 'Administrador' end)::text,null::text,a.avatar_path,a.username
 from celevari_access_private.perfis_admin a where a.publicado and celevari_access_private.equipe_ativa(a.user_id);

-- O mesmo seguidor de dois IDs históricos conta uma única vez no perfil oficial.
create or replace view celevari_access_private.relacoes_sociais with (security_invoker=true) as
 select s.seguidor_id,coalesce(a.id,s.formando_id) perfil_id,(case when a.id is not null then 'administrador' else 'formando' end)::text tipo
 from celevari_access_private.seguidores_formandos s
 join public.formandos f on f.id=s.formando_id
 left join celevari_access_private.perfis_admin a on a.user_id=f.auth_user_id and celevari_access_private.equipe_ativa(a.user_id)
 union
 select s.seguidor_id,s.perfil_id,'administrador'::text from celevari_access_private.seguidores_admin s;

create function celevari_access_private.perfil_formando_canonico(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid; v_perfil uuid;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 select f.auth_user_id into v_user from public.formandos f where f.id=p_id and f.publicado and f.arquivado_em is null;
 if not found or not coalesce(celevari_access_private.equipe_ativa(v_user),false) then return null;end if;
 select a.id into v_perfil from celevari_access_private.perfis_admin a where a.user_id=v_user and a.publicado;
 return jsonb_build_object('equipe',true,'perfil_id',v_perfil);
end;
$$;
create function public.perfil_formando_canonico(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select celevari_access_private.perfil_formando_canonico(p_id)
$$;
create function celevari_access_private.listar_formandos_diretorio_canonico()
returns table(id uuid,nome text,curso text,mensagem text,foto_url text,username text)
language sql stable security definer set search_path='' as $$
 select p.id,p.nome,p.curso,f.mensagem,p.foto_url,p.username
 from celevari_access_private.perfis_sociais_publicados p join public.formandos f on f.id=p.id
 where p.tipo='formando' and auth.uid() is not null and celevari_access_private.acesso_site()
$$;
create or replace function public.listar_formandos_diretorio()
returns table(id uuid,nome text,curso text,mensagem text,foto_url text,username text)
language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.listar_formandos_diretorio_canonico() $$;
revoke all on function celevari_access_private.perfil_formando_canonico(uuid),public.perfil_formando_canonico(uuid),celevari_access_private.listar_formandos_diretorio_canonico() from public,anon,authenticated;
grant execute on function celevari_access_private.perfil_formando_canonico(uuid),public.perfil_formando_canonico(uuid),celevari_access_private.listar_formandos_diretorio_canonico() to authenticated;

create or replace function celevari_access_private.social_seguir(p_formando_id uuid,p_seguir boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_tipo text;
begin
 if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if exists(select 1 from celevari_access_private.perfis_admin a where celevari_access_private.equipe_ativa(a.user_id) and a.user_id=v_user and a.publicado) and not coalesce(celevari_access_private.equipe_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_seguir is null or p_formando_id is null then raise exception 'SOCIAL_INVALIDO' using errcode='22023'; end if;
 select p.user_id,p.tipo into v_dono,v_tipo from celevari_access_private.perfis_sociais_publicados p where p.id=p_formando_id;
 if not found then raise exception 'SOCIAL_PERFIL_INDISPONIVEL' using errcode='42501'; end if;
 if p_seguir and (v_dono=v_user or (v_tipo='formando' and p_formando_id=public.meu_formando_id())) then raise exception 'SOCIAL_AUTO_SEGUIR' using errcode='22023'; end if;
 if v_tipo='administrador' then
  if p_seguir then insert into celevari_access_private.seguidores_admin(seguidor_id,perfil_id) values(v_user,p_formando_id) on conflict do nothing;
  else
   delete from celevari_access_private.seguidores_admin where seguidor_id=v_user and perfil_id=p_formando_id;
   delete from celevari_access_private.seguidores_formandos s using public.formandos f
    where s.seguidor_id=v_user and s.formando_id=f.id and f.auth_user_id=v_dono;
  end if;
 else
  if p_seguir then insert into celevari_access_private.seguidores_formandos(seguidor_id,formando_id) values(v_user,p_formando_id) on conflict do nothing;
  else delete from celevari_access_private.seguidores_formandos where seguidor_id=v_user and formando_id=p_formando_id; end if;
 end if;
 return celevari_access_private.social_resumo(p_formando_id);
end;
$$;
