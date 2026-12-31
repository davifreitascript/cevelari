-- Aplicação exclusivamente após autorização. Sem backfill ou alteração de fotos existentes.
begin;
create table celevari_access_private.avatar_google_inicial (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  url_inicial text,
  reservado_em timestamptz,
  perfil_id uuid,
  bucket text check(bucket in ('perfis-formandos','perfis-administradores')),
  midia_id uuid unique references celevari_access_private.moderacao_midias(id) on delete set null,
  criado_em timestamptz not null default now()
);
alter table celevari_access_private.avatar_google_inicial enable row level security;
revoke all on celevari_access_private.avatar_google_inicial from public,anon,authenticated,service_role;

-- Somente o INSERT original de uma conta Google cria elegibilidade.
-- raw_app_meta_data é definido pelo Auth, não pelo usuário. Nunca reimportar via UPDATE.
create function celevari_access_private.avatar_google_capturar() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_url text;
begin
  if new.raw_app_meta_data->>'provider' <> 'google' or new.raw_app_meta_data->>'provider' is null then return new; end if;
  v_url:=coalesce(new.raw_user_meta_data->>'avatar_url',new.raw_user_meta_data->>'picture');
  if v_url is not null and length(v_url)<=2048 and v_url ~ '^https://lh[0-9]+[.]googleusercontent[.]com/[^[:space:]]+$' then
    insert into celevari_access_private.avatar_google_inicial(usuario_id,url_inicial)
    values(new.id,v_url) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function celevari_access_private.avatar_google_capturar() from public,anon,authenticated,service_role;
create trigger avatar_google_cadastro_inicial after insert on auth.users
for each row execute function celevari_access_private.avatar_google_capturar();

-- O único chamador é a Edge Function, depois de autenticar a sessão e validar MFA e titularidade.
-- Consumo atômico, sem parâmetros externos de URL, sem reimportar após remoção ou rejeição.
create function celevari_access_private.avatar_google_reservar(p_usuario uuid,p_perfil uuid,p_bucket text)
returns text language plpgsql security definer set search_path='' as $$
declare v_url text;
begin
  select url_inicial into v_url from celevari_access_private.avatar_google_inicial
    where usuario_id=p_usuario and reservado_em is null for update;
  if not found or v_url is null then return null; end if;
  if p_bucket='perfis-formandos' then
    if not exists(select 1 from public.formandos f where f.id=p_perfil and f.auth_user_id=p_usuario and f.arquivado_em is null) then return null; end if;
  elsif p_bucket='perfis-administradores' then
    if not exists(select 1 from celevari_access_private.perfis_admin p where p.id=p_perfil and p.user_id=p_usuario and celevari_access_private.equipe_ativa(p_usuario)) then return null; end if;
  else return null; end if;
  update celevari_access_private.avatar_google_inicial set url_inicial=null,reservado_em=now(),perfil_id=p_perfil,bucket=p_bucket where usuario_id=p_usuario;
  if exists(select 1 from celevari_access_private.moderacao_midias m where m.usuario_id=p_usuario and m.destino='avatar')
    or (p_bucket='perfis-formandos' and (exists(select 1 from public.formandos where id=p_perfil and nullif(foto_url,'') is not null)
      or exists(select 1 from public.perfis_formandos where formando_id=p_perfil and avatar_path is not null)))
    or (p_bucket='perfis-administradores' and exists(select 1 from celevari_access_private.perfis_admin where id=p_perfil and avatar_path is not null))
  then return null; end if;
  return v_url;
end;
$$;

create function celevari_access_private.avatar_google_registrar(p_usuario uuid,p_perfil uuid,p_bucket text,p_caminho text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  perform 1 from celevari_access_private.avatar_google_inicial where usuario_id=p_usuario and perfil_id=p_perfil and bucket=p_bucket and reservado_em is not null and midia_id is null for update;
  if not found then raise exception 'AVATAR_INICIAL_INDISPONIVEL'; end if;
  v_id:=public.moderacao_registrar_midia(p_usuario,p_perfil,p_bucket,p_caminho,'avatar');
  update celevari_access_private.avatar_google_inicial set midia_id=v_id where usuario_id=p_usuario;
  return v_id;
end;
$$;
revoke all on function celevari_access_private.avatar_google_reservar(uuid,uuid,text),celevari_access_private.avatar_google_registrar(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function celevari_access_private.avatar_google_reservar(uuid,uuid,text),celevari_access_private.avatar_google_registrar(uuid,uuid,text,text) to service_role;
create function public.avatar_google_reservar(p_usuario uuid,p_perfil uuid,p_bucket text)
returns text language sql security invoker set search_path='' as $$
 select celevari_access_private.avatar_google_reservar(p_usuario,p_perfil,p_bucket)
$$;
create function public.avatar_google_registrar(p_usuario uuid,p_perfil uuid,p_bucket text,p_caminho text)
returns uuid language sql security invoker set search_path='' as $$
 select celevari_access_private.avatar_google_registrar(p_usuario,p_perfil,p_bucket,p_caminho)
$$;
revoke all on function public.avatar_google_reservar(uuid,uuid,text),public.avatar_google_registrar(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.avatar_google_reservar(uuid,uuid,text),public.avatar_google_registrar(uuid,uuid,text,text) to service_role;

-- Só a aprovação já efetuada pela moderação pode promover o avatar inicial.
-- Não substituir fotos existentes nem imagens escolhidas/enviadas pelo usuário.
create function celevari_access_private.avatar_google_aprovado() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.estado<>'pendente' or new.estado<>'aprovada' or new.destino<>'avatar' then return new; end if;
  if not exists(select 1 from celevari_access_private.avatar_google_inicial a where a.midia_id=new.id and a.usuario_id=new.usuario_id and a.perfil_id=new.perfil_id and a.bucket=new.bucket) then return new; end if;
  if exists(select 1 from celevari_access_private.moderacao_midias m where m.usuario_id=new.usuario_id and m.destino='avatar' and m.id<>new.id) then return new; end if;
  if new.bucket='perfis-formandos' then
    perform 1 from public.formandos f where f.id=new.perfil_id and f.auth_user_id=new.usuario_id and f.arquivado_em is null and nullif(f.foto_url,'') is null for update;
    if found then
      insert into public.perfis_formandos(formando_id,avatar_path) values(new.perfil_id,new.caminho)
      on conflict(formando_id) do update set avatar_path=excluded.avatar_path where public.perfis_formandos.avatar_path is null;
    end if;
  elsif new.bucket='perfis-administradores' and celevari_access_private.equipe_ativa(new.usuario_id) then
    update celevari_access_private.perfis_admin set avatar_path=new.caminho
    where id=new.perfil_id and user_id=new.usuario_id and avatar_path is null;
  end if;
  return new;
end;
$$;
revoke all on function celevari_access_private.avatar_google_aprovado() from public,anon,authenticated,service_role;
create trigger avatar_google_promover after update of estado on celevari_access_private.moderacao_midias
for each row execute function celevari_access_private.avatar_google_aprovado();
commit;
