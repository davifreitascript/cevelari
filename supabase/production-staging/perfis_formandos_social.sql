-- Perfil social: username opcional, relações privadas e RPCs de acesso restrito.
begin;
alter table public.perfis_formandos add column username text
  check (username is null or username ~ '^[a-z0-9_]{3,24}$');
create unique index perfis_formandos_username_unico on public.perfis_formandos(username) where username is not null;

create table celevari_access_private.seguidores_formandos (
  seguidor_id uuid not null references auth.users(id) on delete cascade,
  formando_id uuid not null references public.formandos(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key(seguidor_id,formando_id)
);
create index seguidores_formandos_destino on celevari_access_private.seguidores_formandos(formando_id,seguidor_id);
alter table celevari_access_private.seguidores_formandos enable row level security;
revoke all on celevari_access_private.seguidores_formandos from public,anon,authenticated;

-- Salva o perfil e o username na mesma transação, mantendo a regra de nome e os dados privados.
create function celevari_access_private.salvar_perfil_social(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_username text; v_resultado jsonb; v_perfil public.perfis_formandos%rowtype;
begin
  v_id:=public.meu_formando_id();
  if auth.uid() is null or v_id is null or not coalesce(public.is_formando_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then
    raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';
  end if;
  v_username:=nullif(lower(btrim(p_username)),'');
  if v_username is not null and (v_username !~ '^[a-z0-9_]{3,24}$' or v_username in ('admin','administrator','celevari','suporte','support','moderador','oficial','sistema')) then
    raise exception 'USERNAME_INVALIDO' using errcode='22023';
  end if;
  v_resultado:=celevari_access_private.salvar_meu_perfil(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa);
  begin
    update public.perfis_formandos set username=v_username where formando_id=v_id returning * into v_perfil;
  exception when unique_violation then
    raise exception 'USERNAME_INDISPONIVEL' using errcode='23505';
  end;
  return jsonb_set(v_resultado,'{perfil}',to_jsonb(v_perfil));
end;
$$;
create function public.salvar_perfil_social(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text)
returns jsonb language sql security invoker set search_path='' as $$
  select celevari_access_private.salvar_perfil_social(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa,p_username)
$$;
-- Sem alterar a assinatura do diretório em uso por integrações existentes.
create function public.listar_formandos_diretorio()
returns table(id uuid,nome text,curso text,mensagem text,foto_url text,username text)
language sql stable security invoker set search_path='' as $$
  select f.id,f.nome,f.curso,f.mensagem,f.foto_url,p.username
  from public.listar_formandos_publicos() f left join public.perfis_formandos p on p.formando_id=f.id
$$;

create function celevari_access_private.social_resumo(p_formando_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_seguidores bigint; v_seguindo bigint;
begin
  if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
  if p_formando_id is null then
    v_dono:=v_user;
    v_seguidores:=0;
  else
    select f.auth_user_id into v_dono from public.formandos f where f.id=p_formando_id and f.arquivado_em is null and (f.publicado or f.auth_user_id=v_user);
    if not found then raise exception 'SOCIAL_PERFIL_INDISPONIVEL' using errcode='42501'; end if;
    select count(*) into v_seguidores from celevari_access_private.seguidores_formandos s where s.formando_id=p_formando_id;
  end if;
  select count(*) into v_seguindo from celevari_access_private.seguidores_formandos s join public.formandos f on f.id=s.formando_id where s.seguidor_id=v_dono and f.publicado and f.arquivado_em is null;
  return jsonb_build_object('seguidores',v_seguidores,'seguindo',v_seguindo,'eu_sigo',exists(select 1 from celevari_access_private.seguidores_formandos where seguidor_id=v_user and formando_id=p_formando_id),'proprio',v_dono=v_user);
end;
$$;
create function public.social_resumo(p_formando_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select celevari_access_private.social_resumo(p_formando_id)
$$;

create function celevari_access_private.social_seguir(p_formando_id uuid,p_seguir boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid;
begin
  if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
  if p_seguir is null or p_formando_id is null then raise exception 'SOCIAL_INVALIDO' using errcode='22023'; end if;
  if p_seguir then
    select f.auth_user_id into v_dono from public.formandos f where f.id=p_formando_id and f.publicado and f.arquivado_em is null;
    if not found then raise exception 'SOCIAL_PERFIL_INDISPONIVEL' using errcode='42501'; end if;
    if v_dono=v_user or p_formando_id=public.meu_formando_id() then raise exception 'SOCIAL_AUTO_SEGUIR' using errcode='22023'; end if;
    insert into celevari_access_private.seguidores_formandos(seguidor_id,formando_id) values(v_user,p_formando_id) on conflict do nothing;
  else
    delete from celevari_access_private.seguidores_formandos where seguidor_id=v_user and formando_id=p_formando_id;
  end if;
  return celevari_access_private.social_resumo(p_formando_id);
end;
$$;
create function public.social_seguir(p_formando_id uuid,p_seguir boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select celevari_access_private.social_seguir(p_formando_id,p_seguir)
$$;

create function celevari_access_private.social_listar(p_formando_id uuid,p_tipo text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_resumo jsonb; v_lista jsonb; v_total bigint; v_visitantes bigint:=0;
begin
  if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
  if p_tipo is null or p_tipo not in ('seguidores','seguindo') or p_offset is null or p_offset<0 or (p_formando_id is null and p_tipo<>'seguindo') then raise exception 'SOCIAL_INVALIDO' using errcode='22023'; end if;
  v_resumo:=celevari_access_private.social_resumo(p_formando_id);
  if p_formando_id is null then v_dono:=v_user;
  else select f.auth_user_id into v_dono from public.formandos f where f.id=p_formando_id; end if;
  -- Apenas os formandos já publicados podem ser identificados. Visitantes são contabilizados sem IDs ou e-mails.
  with candidatos as (
    select f.id,coalesce(p.nome_exibicao,f.nome)::text nome,f.curso::text curso,f.foto_url::text foto_url,p.avatar_path,p.username
    from public.formandos f left join public.perfis_formandos p on p.formando_id=f.id
    where f.publicado and f.arquivado_em is null and
      ((p_tipo='seguidores' and exists(select 1 from celevari_access_private.seguidores_formandos s where s.formando_id=p_formando_id and s.seguidor_id=f.auth_user_id))
       or (p_tipo='seguindo' and exists(select 1 from celevari_access_private.seguidores_formandos s where s.formando_id=f.id and s.seguidor_id=v_dono)))
  ), lote as (select * from candidatos order by nome,id limit 20 offset p_offset)
  select (select count(*) from candidatos),coalesce((select jsonb_agg(to_jsonb(lote) order by lote.nome,lote.id) from lote),'[]'::jsonb) into v_total,v_lista;
  if p_tipo='seguidores' then v_visitantes:=greatest(0,(v_resumo->>'seguidores')::bigint-v_total); end if;
  return jsonb_build_object('itens',v_lista,'total',v_total,'visitantes',v_visitantes);
end;
$$;
create function public.social_listar(p_formando_id uuid,p_tipo text,p_offset integer)
returns jsonb language sql stable security invoker set search_path='' as $$
 select celevari_access_private.social_listar(p_formando_id,p_tipo,p_offset)
$$;

revoke all on function celevari_access_private.salvar_perfil_social(text,date,text,text,text,text,smallint,text),public.salvar_perfil_social(text,date,text,text,text,text,smallint,text),public.listar_formandos_diretorio(),celevari_access_private.social_resumo(uuid),public.social_resumo(uuid),celevari_access_private.social_seguir(uuid,boolean),public.social_seguir(uuid,boolean),celevari_access_private.social_listar(uuid,text,integer),public.social_listar(uuid,text,integer) from public,anon,authenticated;
grant execute on function celevari_access_private.salvar_perfil_social(text,date,text,text,text,text,smallint,text),public.salvar_perfil_social(text,date,text,text,text,text,smallint,text),public.listar_formandos_diretorio(),celevari_access_private.social_resumo(uuid),public.social_resumo(uuid),celevari_access_private.social_seguir(uuid,boolean),public.social_seguir(uuid,boolean),celevari_access_private.social_listar(uuid,text,integer),public.social_listar(uuid,text,integer) to authenticated;
commit;
