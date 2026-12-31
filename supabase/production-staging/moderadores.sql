begin;
create table celevari_access_private.moderadores (
 user_id uuid primary key references auth.users(id) on delete cascade, ativo boolean not null default true, alterado_em timestamptz not null default now(), alterado_por uuid references auth.users(id) on delete set null
);
create table celevari_access_private.moderadores_auditoria (
 id uuid primary key default gen_random_uuid(), ator uuid references auth.users(id) on delete set null, alvo uuid not null, acao text not null check(acao in ('nomeado','removido')), criado_em timestamptz not null default now()
);
create table celevari_access_private.moderacao_advertencias (
 id uuid primary key default gen_random_uuid(), denuncia_id uuid not null unique references celevari_access_private.moderacao_denuncias(id), usuario_id uuid not null references auth.users(id) on delete cascade, perfil_id uuid not null, motivo text not null, emitida_por uuid references auth.users(id) on delete set null, criado_em timestamptz not null default now()
);
alter table celevari_access_private.moderadores enable row level security;
alter table celevari_access_private.moderadores_auditoria enable row level security;
alter table celevari_access_private.moderacao_advertencias enable row level security;
revoke all on celevari_access_private.moderadores,celevari_access_private.moderadores_auditoria,celevari_access_private.moderacao_advertencias from public,anon,authenticated;
create function celevari_access_private.moderador_ativo(p_usuario uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from celevari_access_private.moderadores m where m.user_id=p_usuario and m.ativo) and not exists(select 1 from public.administradores a where a.user_id=p_usuario)
$$;
create function celevari_access_private.equipe_ativa(p_usuario uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.administradores a where a.user_id=p_usuario) or celevari_access_private.moderador_ativo(p_usuario)
$$;
create function celevari_access_private.is_moderador() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and celevari_access_private.conta_verificada() and celevari_access_private.moderador_ativo(auth.uid())
$$;
create function celevari_access_private.is_moderador_mfa() returns boolean language sql stable security definer set search_path='' as $$
 select celevari_access_private.is_moderador() and coalesce(celevari_access_private.acesso_site(),false) and coalesce(auth.jwt()->>'aal'='aal2',false)
 and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()))
 and exists(select 1 from auth.mfa_factors f where f.user_id=auth.uid() and f.status='verified')
$$;
create function celevari_access_private.equipe_mfa() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.is_admin_mfa(),false) or celevari_access_private.is_moderador_mfa()
$$;
create function public.is_moderador() returns boolean language sql stable security invoker set search_path='' as $$ select celevari_access_private.is_moderador() $$;
create function public.is_moderador_mfa() returns boolean language sql stable security invoker set search_path='' as $$ select celevari_access_private.is_moderador_mfa() $$;
create function public.equipe_mfa() returns boolean language sql stable security invoker set search_path='' as $$ select celevari_access_private.equipe_mfa() $$;
-- Para moderadores, apenas perfis de outras contas comuns; administrador mantém os poderes existentes.
create function celevari_access_private.moderacao_alvo(p_ator uuid,p_alvo uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.administradores a where a.user_id=p_ator) or (celevari_access_private.moderador_ativo(p_ator) and p_alvo is not null and p_ator<>p_alvo and not celevari_access_private.equipe_ativa(p_alvo))
$$;
create function celevari_access_private.moderacao_dono(p_perfil uuid) returns uuid language sql stable security definer set search_path='' as $$
 select coalesce((select user_id from celevari_access_private.perfis_admin where id=p_perfil),(select auth_user_id from public.formandos where id=p_perfil))
$$;
create function celevari_access_private.moderacao_revisor_midia(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select celevari_access_private.equipe_mfa() and exists(select 1 from celevari_access_private.moderacao_midias m where m.id=p_id and m.estado='pendente' and celevari_access_private.moderacao_alvo(auth.uid(),m.usuario_id))
$$;
create function public.moderacao_revisor_midia(p_id uuid) returns boolean language sql stable security invoker set search_path='' as $$ select celevari_access_private.moderacao_revisor_midia(p_id) $$;
create function celevari_access_private.moderacao_quarentena_revisor(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.is_admin_mfa(),false) or (celevari_access_private.is_moderador_mfa() and exists(select 1 from celevari_access_private.moderacao_midias m where m.bucket||'/'||m.caminho=p_name and m.estado='pendente' and celevari_access_private.moderacao_alvo(auth.uid(),m.usuario_id)))
$$;
alter policy moderacao_quarentena_leitura on storage.objects using(bucket_id='moderacao-perfis' and celevari_access_private.moderacao_quarentena_revisor(name));
alter policy moderacao_quarentena_restringir on storage.objects using(bucket_id<>'moderacao-perfis' or celevari_access_private.moderacao_quarentena_revisor(name));
create function celevari_access_private.moderadores_alterar(p_email text,p_ativo boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_qtd bigint;
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
 if p_ativo is null then raise exception 'PEDIDO_INVALIDO';end if;
 select count(*) into v_qtd from auth.users u where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false);
 if v_qtd<>1 then raise exception 'CONTA_INDISPONIVEL';end if;
 select u.id into v_id from auth.users u where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false);
 if v_id=auth.uid() or exists(select 1 from public.administradores a where a.user_id=v_id) then raise exception 'CONTA_ADMIN';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_id::text,90211));
 if p_ativo then
  if not exists(select 1 from public.formandos f where f.auth_user_id=v_id and f.arquivado_em is null) and not exists(select 1 from public.aceites_legais_visitantes a where a.user_id=v_id and a.termos_versao='1.5' and a.privacidade_versao='1.5') then raise exception 'ACEITE_SITE_PENDENTE';end if;
  insert into celevari_access_private.moderadores(user_id,ativo,alterado_por) values(v_id,true,auth.uid()) on conflict(user_id) do update set ativo=true,alterado_em=now(),alterado_por=auth.uid() where not moderadores.ativo;
 else
  update celevari_access_private.moderadores set ativo=false,alterado_em=now(),alterado_por=auth.uid() where user_id=v_id and ativo;
 end if;
 if not found then return false;end if;
 insert into celevari_access_private.moderadores_auditoria(ator,alvo,acao) values(auth.uid(),v_id,case when p_ativo then 'nomeado' else 'removido' end);
 if not p_ativo then update celevari_access_private.perfis_admin set publicado=false where user_id=v_id; end if;
 return true;
end $$;
create function public.moderadores_alterar(p_email text,p_ativo boolean) returns boolean language sql security invoker set search_path='' as $$ select celevari_access_private.moderadores_alterar(p_email,p_ativo) $$;
create function celevari_access_private.moderadores_listar() returns table(email text,ativo boolean,alterado_em timestamptz) language plpgsql stable security definer set search_path='' as $$
begin if not coalesce(public.is_admin_mfa(),false) then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 return query select u.email::text,m.ativo,m.alterado_em from celevari_access_private.moderadores m join auth.users u on u.id=m.user_id order by m.ativo desc,m.alterado_em desc limit 100;
end $$;
create function public.moderadores_listar() returns table(email text,ativo boolean,alterado_em timestamptz) language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.moderadores_listar() $$;
create function celevari_access_private.moderacao_advertir(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare d celevari_access_private.moderacao_denuncias%rowtype; alvo uuid;
begin
 if not celevari_access_private.equipe_mfa() then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 select * into d from celevari_access_private.moderacao_denuncias where id=p_id and estado='pendente' for update;
 if not found then return false;end if;
 alvo:=celevari_access_private.moderacao_dono(d.perfil_id);
 if alvo is null or alvo=auth.uid() or not celevari_access_private.moderacao_alvo(auth.uid(),alvo) then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 insert into celevari_access_private.moderacao_advertencias(denuncia_id,usuario_id,perfil_id,motivo,emitida_por) values(d.id,alvo,d.perfil_id,d.motivo,auth.uid()) on conflict(denuncia_id) do nothing;
 if not found then return false;end if;
 update celevari_access_private.moderacao_denuncias set estado='encerrada',decidido_em=now(),decidido_por=auth.uid() where id=d.id;
 return true;
end $$;
create function public.moderacao_advertir(p_id uuid) returns boolean language sql security invoker set search_path='' as $$ select celevari_access_private.moderacao_advertir(p_id) $$;
create function celevari_access_private.minhas_advertencias() returns table(id uuid,motivo text,criado_em timestamptz) language sql stable security definer set search_path='' as $$
 select a.id,a.motivo,a.criado_em from celevari_access_private.moderacao_advertencias a where auth.uid() is not null and celevari_access_private.acesso_site() and a.usuario_id=auth.uid() order by a.criado_em desc limit 50
$$;
create function public.minhas_advertencias() returns table(id uuid,motivo text,criado_em timestamptz) language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.minhas_advertencias() $$;
create function celevari_access_private.moderacao_historico() returns table(acao text,perfil_id uuid,criado_em timestamptz) language plpgsql stable security definer set search_path='' as $$
begin
 if not celevari_access_private.equipe_mfa() then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 return query select x.acao,x.perfil_id,x.criado_em from (
 select ('Imagem '||m.estado)::text acao,m.perfil_id,m.decidido_em criado_em from celevari_access_private.moderacao_midias m where (m.decidido_por=auth.uid() or public.is_admin_mfa()) and m.decidido_em is not null
 union all select 'Denúncia encerrada'::text,d.perfil_id,d.decidido_em from celevari_access_private.moderacao_denuncias d where (d.decidido_por=auth.uid() or public.is_admin_mfa()) and d.decidido_em is not null
 union all select 'Advertência'::text,a.perfil_id,a.criado_em from celevari_access_private.moderacao_advertencias a where a.emitida_por=auth.uid() or public.is_admin_mfa()
 ) x order by x.criado_em desc limit 100;
end $$;
create function public.moderacao_historico() returns table(acao text,perfil_id uuid,criado_em timestamptz) language sql stable security invoker set search_path='' as $$ select * from celevari_access_private.moderacao_historico() $$;

create or replace function celevari_access_private.admin_perfil_payload(p celevari_access_private.perfis_admin,p_proprio boolean)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('formando',jsonb_build_object('id',p.id,'nome',p.nome,'curso',case when celevari_access_private.moderador_ativo(p.user_id) then 'Moderador' else 'Administrador' end,'mensagem',null,'foto_url',null,'username',p.username,'entrada',to_char(u.created_at at time zone 'America/Bahia','YYYY-MM')),
  'perfil',jsonb_build_object('formando_id',p.id,'nome_exibicao',p.nome,'username',p.username,'bio',p.bio,'avatar_path',p.avatar_path,'capa_path',p.capa_path,'cor','#9b794b','posicao_capa',p.posicao_capa),
  'publicado',p.publicado,'privado',case when p_proprio then jsonb_build_object('nascimento',p.nascimento,'nome_alterado_em',p.nome_alterado_em) else null end)
 from auth.users u where u.id=p.user_id
$$;

create or replace function celevari_access_private.admin_perfil_meu()
returns jsonb language plpgsql security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.equipe_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 insert into celevari_access_private.perfis_admin(user_id,nome) values(auth.uid(),case when celevari_access_private.moderador_ativo(auth.uid()) then 'Moderador' else 'Administrador' end) on conflict(user_id) do nothing;
 select * into p from celevari_access_private.perfis_admin where user_id=auth.uid();
 return celevari_access_private.admin_perfil_payload(p,true);
end;
$$;

create or replace function celevari_access_private.meu_perfil_admin_id()
returns uuid language sql stable security definer set search_path='' as $$
 select p.id from celevari_access_private.perfis_admin p where p.user_id=auth.uid() and celevari_access_private.equipe_mfa() and celevari_access_private.acesso_site()
$$;

create or replace function celevari_access_private.admin_perfil_salvar(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text,p_publicado boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype; v_nome text; v_username text; v_agora timestamptz:=clock_timestamp();
begin
 if auth.uid() is null or not coalesce(celevari_access_private.equipe_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 select * into p from celevari_access_private.perfis_admin where user_id=auth.uid() for update;
 if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 v_nome:=case when p_nome is null then p.nome else btrim(regexp_replace(p_nome,'[[:space:]]+',' ','g')) end;
 v_username:=nullif(lower(btrim(p_username)),'');
 if v_nome is null or char_length(v_nome) not between 2 and 50 or v_nome ~ '[[:cntrl:]]' then raise exception 'PERFIL_NOME_INVALIDO' using errcode='22023'; end if;
 if v_nome is distinct from p.nome and p.nome_alterado_em is not null and v_agora<p.nome_alterado_em+interval '336 hours' then raise exception 'PERFIL_NOME_INTERVALO' using errcode='P0001'; end if;
 if v_username is not null and (v_username !~ '^[a-z0-9_]{3,24}$' or v_username in ('admin','administrator','celevari','suporte','support','moderador','oficial','sistema')) then raise exception 'USERNAME_INVALIDO' using errcode='22023'; end if;
 if p_nascimento is not null and (p_nascimento<date '1900-01-01' or p_nascimento>(v_agora at time zone 'America/Bahia')::date) then raise exception 'PERFIL_NASCIMENTO_INVALIDO' using errcode='22023'; end if;
 if p_publicado is null then raise exception 'PERFIL_INVALIDO' using errcode='22023'; end if;
 if p_publicado and (v_nome in ('Administrador','Moderador') or v_username is null) then raise exception 'PERFIL_PUBLICACAO_INCOMPLETA' using errcode='22023'; end if;
 begin
 update celevari_access_private.perfis_admin set nome=v_nome,username=v_username,bio=p_bio,avatar_path=p_avatar_path,capa_path=p_capa_path,posicao_capa=p_posicao_capa,nascimento=p_nascimento,publicado=p_publicado,
 nome_alterado_em=case when v_nome is distinct from p.nome then v_agora else p.nome_alterado_em end where id=p.id returning * into p;
 exception when unique_violation then raise exception 'USERNAME_INDISPONIVEL' using errcode='23505'; end;
 return celevari_access_private.admin_perfil_payload(p,true);
end;
$$;

create or replace function celevari_access_private.admin_perfil_publico(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p celevari_access_private.perfis_admin%rowtype;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 select a.* into p from celevari_access_private.perfis_admin a where celevari_access_private.equipe_ativa(a.user_id) and a.id=p_id and a.publicado;
 if not found then return null; end if;
 return celevari_access_private.admin_perfil_payload(p,false);
end;
$$;

create or replace function celevari_access_private.admin_perfis_publicos()
returns table(id uuid,nome text,username text,bio text,avatar_path text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 return query select a.id,a.nome,a.username,a.bio,a.avatar_path from celevari_access_private.perfis_admin a where celevari_access_private.equipe_ativa(a.user_id) and a.publicado order by a.nome,a.id;
end;
$$;

create or replace function celevari_access_private.admin_midia_leitura(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and celevari_access_private.acesso_site() and exists(
  select 1 from celevari_access_private.perfis_admin p where celevari_access_private.equipe_ativa(p.user_id) and ((p.publicado and (p.avatar_path=p_path or p.capa_path=p_path)) or
    (p.user_id=auth.uid() and celevari_access_private.equipe_mfa() and p_path like p.id::text||'/%'))
 )
$$;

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
   if not found then select a.user_id,'administrador' into v_dono,v_tipo from celevari_access_private.perfis_admin a where a.id=p_formando_id and a.user_id=v_user and celevari_access_private.equipe_mfa(); end if;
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
 if exists(select 1 from celevari_access_private.perfis_admin a where celevari_access_private.equipe_ativa(a.user_id) and a.user_id=v_user and a.publicado) and not coalesce(celevari_access_private.equipe_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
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

create or replace function celevari_access_private.notificacoes_social_unificadas(p_admin boolean)
returns table(id uuid,criado_em timestamptz,perfil_publico_id uuid,nome text,username text,tipo text)
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
 if p_admin then
  if not coalesce(celevari_access_private.equipe_mfa(),false) then raise exception 'SOCIAL_ACESSO_NEGADO' using errcode='42501'; end if;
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

create or replace view celevari_access_private.perfis_sociais_publicados with (security_invoker=true) as
 select f.id,f.auth_user_id user_id,'formando'::text tipo,coalesce(p.nome_exibicao,f.nome)::text nome,f.curso::text curso,f.foto_url::text foto_url,p.avatar_path,p.username
 from public.formandos f left join public.perfis_formandos p on p.formando_id=f.id where f.publicado and f.arquivado_em is null
 union all
 select a.id,a.user_id,'administrador'::text,a.nome,(case when celevari_access_private.moderador_ativo(a.user_id) then 'Moderador' else 'Administrador' end)::text,null::text,a.avatar_path,a.username from celevari_access_private.perfis_admin a where a.publicado and celevari_access_private.equipe_ativa(a.user_id);
create or replace function celevari_access_private.nivel_verificacao(p_user uuid)
returns text language sql stable security definer set search_path='' as $$
 select case
  when p_user is null then null
  when exists(select 1 from public.administradores a where a.user_id=p_user) then 'equipe'
  when celevari_access_private.moderador_ativo(p_user) and exists(select 1 from auth.mfa_factors m where m.user_id=p_user and m.status='verified') then 'moderador'
  when exists(select 1 from auth.mfa_factors m where m.user_id=p_user and m.status='verified') then 'bronze'
  else null end
$$;
create or replace function celevari_access_private.selos_perfis(p_ids uuid[],p_proprio boolean)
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
  select a.id,a.user_id from celevari_access_private.perfis_admin a where a.id=any(p_ids) and a.user_id=auth.uid() and celevari_access_private.equipe_mfa()
 ), resultados as (
  select p.id,celevari_access_private.nivel_verificacao(p.user_id) selo from permitidos p
  union all select null::uuid,celevari_access_private.nivel_verificacao(auth.uid()) where p_proprio
 )
 select r.id,r.selo from resultados r where r.selo is not null;
end;
$$;
create or replace function public.moderacao_registrar_midia(p_usuario uuid,p_perfil uuid,p_bucket text,p_caminho text,p_destino text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v uuid;
begin
 if p_bucket='perfis-formandos' then
  if not exists(select 1 from public.formandos f where f.id=p_perfil and f.auth_user_id=p_usuario and f.arquivado_em is null) then raise exception 'MODERACAO_ACESSO_NEGADO'; end if;
 elsif p_bucket='perfis-administradores' then
  if not exists(select 1 from celevari_access_private.perfis_admin p where p.id=p_perfil and p.user_id=p_usuario and celevari_access_private.equipe_ativa(p_usuario)) then raise exception 'MODERACAO_ACESSO_NEGADO'; end if;
 else raise exception 'MODERACAO_DESTINO_INVALIDO';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,73091));
 if (select count(*) from celevari_access_private.moderacao_midias m where m.usuario_id=p_usuario and (m.estado='pendente' or m.criado_em>now()-interval '1 hour'))>=12 then raise exception 'MODERACAO_LIMITE';end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='moderacao-perfis' and o.name=p_bucket||'/'||p_caminho) then raise exception 'MODERACAO_ARQUIVO_INDISPONIVEL';end if;
 insert into celevari_access_private.moderacao_midias(usuario_id,perfil_id,bucket,caminho,destino) values(p_usuario,p_perfil,p_bucket,p_caminho,p_destino) returning id into v;return v;
end;
$$;
create or replace function public.moderacao_decidir_midia(p_id uuid,p_aprovar boolean,p_revisor uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare m celevari_access_private.moderacao_midias%rowtype;
begin
 if p_aprovar is null or not celevari_access_private.equipe_ativa(p_revisor) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 select * into m from celevari_access_private.moderacao_midias where id=p_id for update;
 if not found or m.estado<>'pendente' or not celevari_access_private.moderacao_alvo(p_revisor,m.usuario_id) then return false;end if;
 if p_aprovar and not exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.caminho) then raise exception 'MODERACAO_ARQUIVO_INDISPONIVEL';end if;
 update celevari_access_private.moderacao_midias set estado=case when p_aprovar then 'aprovada' else 'rejeitada' end,decidido_em=now(),decidido_por=p_revisor where id=p_id;return true;
end;
$$;
create or replace function celevari_access_private.moderacao_minhas_midias(p_bucket text)
returns table(id uuid,caminho text,destino text,estado text,criado_em timestamptz) language plpgsql stable security definer set search_path='' as $$
declare perfil uuid;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 if p_bucket='perfis-formandos' and public.is_formando_mfa() then perfil:=public.meu_formando_id();
 elsif p_bucket='perfis-administradores' and celevari_access_private.equipe_mfa() then perfil:=public.meu_perfil_admin_id();
 else raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 return query select m.id,m.caminho,m.destino,m.estado,m.criado_em from celevari_access_private.moderacao_midias m where m.usuario_id=auth.uid() and m.perfil_id=perfil and m.bucket=p_bucket order by m.criado_em desc limit 40;
end;
$$;
create or replace function celevari_access_private.moderacao_admin_listar()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.equipe_mfa(),false) then raise exception 'MODERACAO_ACESSO_NEGADO' using errcode='42501';end if;
 return jsonb_build_object('termos',coalesce((select jsonb_agg(to_jsonb(t) order by t.termo) from (select id,termo,ativo from celevari_access_private.moderacao_termos order by termo limit 300)t),'[]'::jsonb),
 'midias',coalesce((select jsonb_agg(to_jsonb(m) order by m.criado_em) from (select id,perfil_id,bucket,caminho,destino,estado,criado_em from celevari_access_private.moderacao_midias where estado='pendente' and celevari_access_private.moderacao_alvo(auth.uid(),usuario_id) order by criado_em limit 100)m),'[]'::jsonb),
 'denuncias',coalesce((select jsonb_agg(to_jsonb(d) order by d.criado_em) from (select d.id,d.perfil_id,d.motivo,d.estado,d.criado_em,case when exists(select 1 from celevari_access_private.perfis_admin a where a.id=d.perfil_id) then 'administrador' else 'formando' end tipo from celevari_access_private.moderacao_denuncias d where d.estado='pendente' and celevari_access_private.moderacao_alvo(auth.uid(),celevari_access_private.moderacao_dono(d.perfil_id)) order by d.criado_em limit 100)d),'[]'::jsonb));
end;
$$;
create or replace function celevari_access_private.moderacao_admin_encerrar(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.equipe_mfa(),false) then raise exception 'MODERACAO_ACESSO_NEGADO';end if;
 update celevari_access_private.moderacao_denuncias set estado='encerrada',decidido_em=now(),decidido_por=auth.uid() where id=p_id and estado='pendente' and celevari_access_private.moderacao_alvo(auth.uid(),celevari_access_private.moderacao_dono(perfil_id));return found;
end;
$$;
revoke all on function celevari_access_private.moderador_ativo(uuid),celevari_access_private.equipe_ativa(uuid),celevari_access_private.moderacao_alvo(uuid,uuid),celevari_access_private.moderacao_dono(uuid),public.is_moderador(),public.is_moderador_mfa(),public.equipe_mfa(),public.moderacao_revisor_midia(uuid),public.moderadores_alterar(text,boolean),public.moderadores_listar(),public.moderacao_advertir(uuid),public.minhas_advertencias(),public.moderacao_historico(),celevari_access_private.is_moderador(),celevari_access_private.is_moderador_mfa(),celevari_access_private.equipe_mfa(),celevari_access_private.moderacao_revisor_midia(uuid),celevari_access_private.moderacao_quarentena_revisor(text),celevari_access_private.moderadores_alterar(text,boolean),celevari_access_private.moderadores_listar(),celevari_access_private.moderacao_advertir(uuid),celevari_access_private.minhas_advertencias(),celevari_access_private.moderacao_historico() from public,anon,authenticated;
grant execute on function public.is_moderador(),public.is_moderador_mfa(),public.equipe_mfa(),public.moderacao_revisor_midia(uuid),public.moderadores_alterar(text,boolean),public.moderadores_listar(),public.moderacao_advertir(uuid),public.minhas_advertencias(),public.moderacao_historico(),celevari_access_private.is_moderador(),celevari_access_private.is_moderador_mfa(),celevari_access_private.equipe_mfa(),celevari_access_private.moderacao_revisor_midia(uuid),celevari_access_private.moderacao_quarentena_revisor(text),celevari_access_private.moderadores_alterar(text,boolean),celevari_access_private.moderadores_listar(),celevari_access_private.moderacao_advertir(uuid),celevari_access_private.minhas_advertencias(),celevari_access_private.moderacao_historico() to authenticated;
grant execute on function celevari_access_private.moderador_ativo(uuid),celevari_access_private.equipe_ativa(uuid),celevari_access_private.moderacao_alvo(uuid,uuid),celevari_access_private.moderacao_dono(uuid) to service_role;
commit;
