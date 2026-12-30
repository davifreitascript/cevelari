-- Perfil administrativo independente, visibilidade opt-in e rede social unificada.
begin;
create table celevari_access_private.perfis_admin (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 nome text not null default 'Administrador' check(char_length(nome) between 2 and 50 and nome !~ '[[:cntrl:]]'),
 username text unique check(username is null or username ~ '^[a-z0-9_]{3,24}$'),
 bio text check(bio is null or char_length(bio)<=300),
 avatar_path text check(avatar_path is null or avatar_path ~ ('^'||id::text||'/[0-9a-f-]{36}[.](jpg|png|webp)$')),
 capa_path text check(capa_path is null or capa_path ~ ('^'||id::text||'/[0-9a-f-]{36}[.](jpg|png|webp)$')),
 posicao_capa smallint not null default 50 check(posicao_capa between 0 and 100),
 nascimento date check(nascimento is null or nascimento>=date '1900-01-01'),
 nome_alterado_em timestamptz,
 publicado boolean not null default false,
 criado_em timestamptz not null default now()
);
alter table celevari_access_private.perfis_admin enable row level security;
revoke all on celevari_access_private.perfis_admin from public,anon,authenticated;

-- Ambos os tipos de perfil compartilham um namespace de usernames.
create function celevari_access_private.username_social_unico()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.username is null then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.username,839517));
 if (tg_table_schema='public' and exists(select 1 from celevari_access_private.perfis_admin a where a.username=new.username))
 or (tg_table_schema='celevari_access_private' and exists(select 1 from public.perfis_formandos p where p.username=new.username)) then
   raise exception 'USERNAME_INDISPONIVEL' using errcode='23505';
 end if;
 return new;
end;
$$;
revoke all on function celevari_access_private.username_social_unico() from public,anon,authenticated;
create trigger username_formando_global before insert or update of username on public.perfis_formandos for each row execute function celevari_access_private.username_social_unico();
create trigger username_admin_global before insert or update of username on celevari_access_private.perfis_admin for each row execute function celevari_access_private.username_social_unico();

create function celevari_access_private.admin_perfil_payload(p celevari_access_private.perfis_admin,p_proprio boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('formando',jsonb_build_object('id',p.id,'nome',p.nome,'curso','Administrador','mensagem',null,'foto_url',null,'username',p.username,'entrada',to_char(u.created_at at time zone 'America/Bahia','YYYY-MM')),
  'perfil',jsonb_build_object('formando_id',p.id,'nome_exibicao',p.nome,'username',p.username,'bio',p.bio,'avatar_path',p.avatar_path,'capa_path',p.capa_path,'cor','#9b794b','posicao_capa',p.posicao_capa),
  'publicado',p.publicado,'privado',case when p_proprio then jsonb_build_object('nascimento',p.nascimento,'nome_alterado_em',p.nome_alterado_em) else null end)
 from auth.users u where u.id=p.user_id
$$;
revoke all on function celevari_access_private.admin_perfil_payload(celevari_access_private.perfis_admin,boolean) from public,anon,authenticated;

create function celevari_access_private.admin_perfil_meu()
returns jsonb language plpgsql security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype;
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 insert into celevari_access_private.perfis_admin(user_id) values(auth.uid()) on conflict(user_id) do nothing;
 select * into p from celevari_access_private.perfis_admin where user_id=auth.uid();
 return celevari_access_private.admin_perfil_payload(p,true);
end;
$$;
create function public.admin_perfil_meu() returns jsonb language sql security invoker set search_path='' as $$ select celevari_access_private.admin_perfil_meu() $$;
create function celevari_access_private.meu_perfil_admin_id()
returns uuid language sql stable security definer set search_path='' as $$
 select p.id from celevari_access_private.perfis_admin p where p.user_id=auth.uid() and public.is_admin_mfa() and celevari_access_private.acesso_site()
$$;
create function public.meu_perfil_admin_id() returns uuid language sql stable security invoker set search_path='' as $$ select celevari_access_private.meu_perfil_admin_id() $$;

create function celevari_access_private.admin_perfil_salvar(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text,p_publicado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype; v_nome text; v_username text; v_agora timestamptz:=clock_timestamp();
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 select * into p from celevari_access_private.perfis_admin where user_id=auth.uid() for update;
 if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 v_nome:=case when p_nome is null then p.nome else btrim(regexp_replace(p_nome,'[[:space:]]+',' ','g')) end;
 v_username:=nullif(lower(btrim(p_username)),'');
 if v_nome is null or char_length(v_nome) not between 2 and 50 or v_nome ~ '[[:cntrl:]]' then raise exception 'PERFIL_NOME_INVALIDO' using errcode='22023'; end if;
 if v_nome is distinct from p.nome and p.nome_alterado_em is not null and v_agora<p.nome_alterado_em+interval '336 hours' then raise exception 'PERFIL_NOME_INTERVALO' using errcode='P0001'; end if;
 if v_username is not null and (v_username !~ '^[a-z0-9_]{3,24}$' or v_username in ('admin','administrator','celevari','suporte','support','moderador','oficial','sistema')) then raise exception 'USERNAME_INVALIDO' using errcode='22023'; end if;
 if p_nascimento is not null and (p_nascimento<date '1900-01-01' or p_nascimento>(v_agora at time zone 'America/Bahia')::date) then raise exception 'PERFIL_NASCIMENTO_INVALIDO' using errcode='22023'; end if;
 if p_publicado is null then raise exception 'PERFIL_INVALIDO' using errcode='22023'; end if;
 if p_publicado and (v_nome='Administrador' or v_username is null) then raise exception 'PERFIL_PUBLICACAO_INCOMPLETA' using errcode='22023'; end if;
 begin
 update celevari_access_private.perfis_admin set nome=v_nome,username=v_username,bio=p_bio,avatar_path=p_avatar_path,capa_path=p_capa_path,posicao_capa=p_posicao_capa,nascimento=p_nascimento,publicado=p_publicado,
 nome_alterado_em=case when v_nome is distinct from p.nome then v_agora else p.nome_alterado_em end where id=p.id returning * into p;
 exception when unique_violation then raise exception 'USERNAME_INDISPONIVEL' using errcode='23505'; end;
 return celevari_access_private.admin_perfil_payload(p,true);
end;
$$;
create function public.admin_perfil_salvar(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text,p_publicado boolean)
returns jsonb language sql security invoker set search_path='' as $$ select celevari_access_private.admin_perfil_salvar(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa,p_username,p_publicado) $$;

create function celevari_access_private.admin_perfil_publico(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 select a.* into p from celevari_access_private.perfis_admin a join public.administradores adm on adm.user_id=a.user_id where a.id=p_id and a.publicado;
 if not found then return null; end if;
 return celevari_access_private.admin_perfil_payload(p,false);
end;
$$;
create function public.admin_perfil_publico(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select celevari_access_private.admin_perfil_publico(p_id) $$;
create function celevari_access_private.admin_perfis_publicos()
returns table(id uuid,nome text,username text,bio text,avatar_path text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 return query select a.id,a.nome,a.username,a.bio,a.avatar_path from celevari_access_private.perfis_admin a join public.administradores adm on adm.user_id=a.user_id where a.publicado order by a.nome,a.id;
end;
$$;
create function public.admin_perfis_publicos() returns table(id uuid,nome text,username text,bio text,avatar_path text) language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.admin_perfis_publicos() $$;

-- Bucket isolado, acessível apenas por sessão verificada; upload exclusivamente pela função segura.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('perfis-administradores','perfis-administradores',false,5242880,array['image/jpeg','image/png','image/webp']);
create function celevari_access_private.admin_midia_leitura(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and celevari_access_private.acesso_site() and exists(
  select 1 from celevari_access_private.perfis_admin p join public.administradores a on a.user_id=p.user_id
  where (p.publicado and (p.avatar_path=p_path or p.capa_path=p_path)) or
    (p.user_id=auth.uid() and public.is_admin_mfa() and p_path like p.id::text||'/%')
 )
$$;
create policy admin_perfil_midia_leitura on storage.objects for select to authenticated using(bucket_id='perfis-administradores' and celevari_access_private.admin_midia_leitura(name));
create policy admin_perfil_midia_restringir on storage.objects as restrictive for select to authenticated using(bucket_id<>'perfis-administradores' or celevari_access_private.admin_midia_leitura(name));
create policy admin_perfil_midia_anon on storage.objects as restrictive for select to anon using(bucket_id<>'perfis-administradores');
create policy admin_perfil_midia_insert on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id<>'perfis-administradores');
create policy admin_perfil_midia_update on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'perfis-administradores') with check(bucket_id<>'perfis-administradores');
create policy admin_perfil_midia_delete on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'perfis-administradores');

-- Relações e eventos de perfis administrativos; nenhum registro de formando ou pagamento é criado.
create table celevari_access_private.seguidores_admin (
 seguidor_id uuid not null references auth.users(id) on delete cascade,
 perfil_id uuid not null references celevari_access_private.perfis_admin(id) on delete cascade,
 criado_em timestamptz not null default now(), primary key(seguidor_id,perfil_id)
);
create index seguidores_admin_destino on celevari_access_private.seguidores_admin(perfil_id,seguidor_id);
alter table celevari_access_private.seguidores_admin enable row level security;
revoke all on celevari_access_private.seguidores_admin from public,anon,authenticated;
create table celevari_access_private.notificacoes_admin_social (
 id uuid primary key default gen_random_uuid(),
 perfil_id uuid not null references celevari_access_private.perfis_admin(id) on delete cascade,
 seguidor_id uuid not null references auth.users(id) on delete cascade,
 criado_em timestamptz not null default now(), unique(perfil_id,seguidor_id)
);
create index notificacoes_admin_social_destino on celevari_access_private.notificacoes_admin_social(perfil_id,criado_em desc,id desc);
alter table celevari_access_private.notificacoes_admin_social enable row level security;
revoke all on celevari_access_private.notificacoes_admin_social from public,anon,authenticated;
create function celevari_access_private.registrar_notificacao_admin()
returns trigger language plpgsql security definer set search_path='' as $$
begin insert into celevari_access_private.notificacoes_admin_social(perfil_id,seguidor_id,criado_em) values(new.perfil_id,new.seguidor_id,new.criado_em) on conflict(perfil_id,seguidor_id) do nothing; return new; end;
$$;
revoke all on function celevari_access_private.registrar_notificacao_admin() from public,anon,authenticated;
create trigger seguidores_admin_notificar after insert on celevari_access_private.seguidores_admin for each row execute function celevari_access_private.registrar_notificacao_admin();

-- Projeção interna somente de perfis publicados e com funções válidas; user_id nunca retornado ao cliente.
create view celevari_access_private.perfis_sociais_publicados with (security_invoker=true) as
 select f.id,f.auth_user_id user_id,'formando'::text tipo,coalesce(p.nome_exibicao,f.nome)::text nome,f.curso::text curso,f.foto_url::text foto_url,p.avatar_path,p.username
 from public.formandos f left join public.perfis_formandos p on p.formando_id=f.id where f.publicado and f.arquivado_em is null
 union all
 select a.id,a.user_id,'administrador'::text,a.nome,'Administrador'::text,null::text,a.avatar_path,a.username from celevari_access_private.perfis_admin a join public.administradores ad on ad.user_id=a.user_id where a.publicado;
revoke all on celevari_access_private.perfis_sociais_publicados from public,anon,authenticated;
create view celevari_access_private.relacoes_sociais with (security_invoker=true) as
 select seguidor_id,formando_id perfil_id,'formando'::text tipo from celevari_access_private.seguidores_formandos
 union all select seguidor_id,perfil_id,'administrador'::text from celevari_access_private.seguidores_admin;
revoke all on celevari_access_private.relacoes_sociais from public,anon,authenticated;

create or replace function celevari_access_private.social_resumo(p_formando_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_tipo text; v_seguidores bigint:=0; v_seguindo bigint:=0;
begin
 if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_formando_id is null then v_dono:=v_user;
 else
  select p.user_id,p.tipo into v_dono,v_tipo from celevari_access_private.perfis_sociais_publicados p where p.id=p_formando_id;
  if not found then
   select f.auth_user_id,'formando' into v_dono,v_tipo from public.formandos f where f.id=p_formando_id and f.auth_user_id=v_user and f.arquivado_em is null and public.is_formando_mfa();
   if not found then select a.user_id,'administrador' into v_dono,v_tipo from celevari_access_private.perfis_admin a where a.id=p_formando_id and a.user_id=v_user and public.is_admin_mfa(); end if;
   if v_tipo is null then raise exception 'SOCIAL_PERFIL_INDISPONIVEL' using errcode='42501'; end if;
  end if;
  select count(*) into v_seguidores from celevari_access_private.relacoes_sociais r where r.perfil_id=p_formando_id and r.tipo=v_tipo;
 end if;
 select count(*) into v_seguindo from celevari_access_private.relacoes_sociais r join celevari_access_private.perfis_sociais_publicados p on p.id=r.perfil_id and p.tipo=r.tipo where r.seguidor_id=v_dono;
 return jsonb_build_object('seguidores',v_seguidores,'seguindo',v_seguindo,'eu_sigo',exists(select 1 from celevari_access_private.relacoes_sociais r where r.seguidor_id=v_user and r.perfil_id=p_formando_id and r.tipo=v_tipo),'proprio',coalesce(v_dono=v_user,false));
end;
$$;
create or replace function celevari_access_private.social_seguir(p_formando_id uuid,p_seguir boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_tipo text;
begin
 if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if exists(select 1 from celevari_access_private.perfis_admin a join public.administradores ad on ad.user_id=a.user_id where a.user_id=v_user and a.publicado) and not coalesce(public.is_admin_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_seguir is null or p_formando_id is null then raise exception 'SOCIAL_INVALIDO' using errcode='22023'; end if;
 select p.user_id,p.tipo into v_dono,v_tipo from celevari_access_private.perfis_sociais_publicados p where p.id=p_formando_id;
 if not found then raise exception 'SOCIAL_PERFIL_INDISPONIVEL' using errcode='42501'; end if;
 if p_seguir and (v_dono=v_user or (v_tipo='formando' and p_formando_id=public.meu_formando_id())) then raise exception 'SOCIAL_AUTO_SEGUIR' using errcode='22023'; end if;
 if v_tipo='administrador' then
  if p_seguir then insert into celevari_access_private.seguidores_admin(seguidor_id,perfil_id) values(v_user,p_formando_id) on conflict do nothing;
  else delete from celevari_access_private.seguidores_admin where seguidor_id=v_user and perfil_id=p_formando_id; end if;
 else
  if p_seguir then insert into celevari_access_private.seguidores_formandos(seguidor_id,formando_id) values(v_user,p_formando_id) on conflict do nothing;
  else delete from celevari_access_private.seguidores_formandos where seguidor_id=v_user and formando_id=p_formando_id; end if;
 end if;
 return celevari_access_private.social_resumo(p_formando_id);
end;
$$;
create or replace function celevari_access_private.social_listar(p_formando_id uuid,p_tipo text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_dono uuid; v_tipo text; v_resumo jsonb; v_total bigint; v_lista jsonb; v_visitantes bigint:=0;
begin
 if v_user is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_tipo is null or p_tipo not in ('seguidores','seguindo') or p_offset is null or p_offset<0 or (p_formando_id is null and p_tipo<>'seguindo') then raise exception 'SOCIAL_INVALIDO' using errcode='22023'; end if;
 v_resumo:=celevari_access_private.social_resumo(p_formando_id);
 if p_formando_id is null then v_dono:=v_user;
 else
  select user_id,tipo into v_dono,v_tipo from celevari_access_private.perfis_sociais_publicados where id=p_formando_id;
  if not found then
   select auth_user_id,'formando' into v_dono,v_tipo from public.formandos where id=p_formando_id;
   if not found then select user_id,'administrador' into v_dono,v_tipo from celevari_access_private.perfis_admin where id=p_formando_id; end if;
  end if;
 end if;
 -- Uma identidade por conta na lista de seguidores, priorizando o perfil administrativo quando publicado.
 with identidades as (
  select distinct on(user_id) id,user_id,tipo,nome,curso,foto_url,avatar_path,username
  from celevari_access_private.perfis_sociais_publicados where user_id is not null order by user_id,tipo,id
 ), candidatos as (
  select p.id,p.tipo,p.nome,p.curso,p.foto_url,p.avatar_path,p.username from identidades p
  where p_tipo='seguidores' and exists(select 1 from celevari_access_private.relacoes_sociais r where r.perfil_id=p_formando_id and r.tipo=v_tipo and r.seguidor_id=p.user_id)
  union all
  select p.id,p.tipo,p.nome,p.curso,p.foto_url,p.avatar_path,p.username from celevari_access_private.perfis_sociais_publicados p
  where p_tipo='seguindo' and exists(select 1 from celevari_access_private.relacoes_sociais r where r.perfil_id=p.id and r.tipo=p.tipo and r.seguidor_id=v_dono)
 ), lote as(select * from candidatos order by nome,id limit 20 offset p_offset)
 select (select count(*) from candidatos),coalesce((select jsonb_agg(to_jsonb(lote) order by lote.nome,lote.id) from lote),'[]'::jsonb) into v_total,v_lista;
 if p_tipo='seguidores' then v_visitantes:=greatest(0,(v_resumo->>'seguidores')::bigint-v_total); end if;
 return jsonb_build_object('itens',v_lista,'total',v_total,'visitantes',v_visitantes);
end;
$$;

-- Mantém RPC antiga da central; novo RPC unificado devolve tipo do perfil público, sem auth IDs.
create function celevari_access_private.notificacoes_social_unificadas(p_admin boolean)
returns table(id uuid,criado_em timestamptz,perfil_publico_id uuid,nome text,username text,tipo text)
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_admin then
  if not coalesce(public.is_admin_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
  v_id:=celevari_access_private.meu_perfil_admin_id();
 else
  if not coalesce(public.is_formando_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
  v_id:=public.meu_formando_id();
 end if;
 return query with eventos as(
  select n.id,n.criado_em,n.seguidor_id from celevari_access_private.notificacoes_admin_social n where p_admin and n.perfil_id=v_id
  union all select n.id,n.criado_em,n.seguidor_id from celevari_access_private.notificacoes_seguidores n where not p_admin and n.formando_id=v_id
 ) select e.id,e.criado_em,p.id,p.nome,p.username,p.tipo from eventos e
 left join lateral (select x.id,x.nome,x.username,x.tipo from celevari_access_private.perfis_sociais_publicados x where x.user_id=e.seguidor_id order by x.tipo,x.id limit 1) p on true
 order by e.criado_em desc,e.id desc limit 40;
end;
$$;
create function public.notificacoes_social_unificadas(p_admin boolean)
returns table(id uuid,criado_em timestamptz,perfil_publico_id uuid,nome text,username text,tipo text)
language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.notificacoes_social_unificadas(p_admin) $$;

revoke all on function celevari_access_private.admin_perfil_meu(),public.admin_perfil_meu(),celevari_access_private.meu_perfil_admin_id(),public.meu_perfil_admin_id(),celevari_access_private.admin_perfil_salvar(text,date,text,text,text,text,smallint,text,boolean),public.admin_perfil_salvar(text,date,text,text,text,text,smallint,text,boolean),celevari_access_private.admin_perfil_publico(uuid),public.admin_perfil_publico(uuid),celevari_access_private.admin_perfis_publicos(),public.admin_perfis_publicos(),celevari_access_private.admin_midia_leitura(text),celevari_access_private.notificacoes_social_unificadas(boolean),public.notificacoes_social_unificadas(boolean) from public,anon,authenticated;
grant execute on function celevari_access_private.admin_perfil_meu(),public.admin_perfil_meu(),celevari_access_private.meu_perfil_admin_id(),public.meu_perfil_admin_id(),celevari_access_private.admin_perfil_salvar(text,date,text,text,text,text,smallint,text,boolean),public.admin_perfil_salvar(text,date,text,text,text,text,smallint,text,boolean),celevari_access_private.admin_perfil_publico(uuid),public.admin_perfil_publico(uuid),celevari_access_private.admin_perfis_publicos(),public.admin_perfis_publicos(),celevari_access_private.admin_midia_leitura(text),celevari_access_private.notificacoes_social_unificadas(boolean),public.notificacoes_social_unificadas(boolean) to authenticated;
commit;
