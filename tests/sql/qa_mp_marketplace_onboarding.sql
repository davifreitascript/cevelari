-- Homologação isolada. Não adicionar ao pipeline de migrações da produção.
begin;
create schema if not exists mp_marketplace;
create table mp_marketplace.oauth (
  estado_hash text primary key check (estado_hash ~ '^[0-9a-f]{64}$'),
  formando_id uuid not null references public.formandos(id),
  usuario_id uuid not null,
  sessao_id uuid not null,
  verificador text not null check (verificador ~ '^[A-Za-z0-9_-]{43}$'),
  expira_em timestamptz not null default (clock_timestamp()+interval '10 minutes'),
  consumido_em timestamptz,
  finalizado_em timestamptz
);
create table mp_marketplace.conexoes (
  formando_id uuid primary key references public.formandos(id),
  vendedor_id text not null unique check (vendedor_id ~ '^[1-9][0-9]{0,14}$'),
  segredo_id uuid not null unique,
  expira_em timestamptz not null,
  pix_disponivel boolean not null default false,
  ativo boolean not null default true,
  atualizado_em timestamptz not null default clock_timestamp()
);
alter table mp_marketplace.oauth enable row level security;
alter table mp_marketplace.conexoes enable row level security;
revoke all on mp_marketplace.oauth,mp_marketplace.conexoes from public,anon,authenticated;

create function public.mp_marketplace_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; c mp_marketplace.conexoes%rowtype;
begin
  v_id:=public.pix_direto_meu_formando();
  select * into c from mp_marketplace.conexoes where formando_id=v_id;
  return jsonb_build_object('conectada',coalesce(c.ativo and c.expira_em>clock_timestamp(),false),
    'pix_disponivel',coalesce(c.ativo and c.expira_em>clock_timestamp() and c.pix_disponivel,false));
end $$;

create function public.mp_marketplace_iniciar_conta(p_hash text,p_verificador text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=public.pix_direto_meu_formando();
  if public.consultar_meu_aceite_legal() is distinct from true or p_hash !~ '^[0-9a-f]{64}$' or p_verificador !~ '^[A-Za-z0-9_-]{43}$' then return false; end if;
  perform 1 from public.formandos where id=v_id for update;
  if (select count(*) from mp_marketplace.oauth where formando_id=v_id and expira_em>clock_timestamp())>=5 then return false; end if;
  insert into mp_marketplace.oauth(estado_hash,formando_id,usuario_id,sessao_id,verificador)
    values(p_hash,v_id,auth.uid(),(auth.jwt()->>'session_id')::uuid,p_verificador);
  return true;
end $$;

create function public.mp_marketplace_consumir_conta(p_hash text) returns table(verificador text)
language sql security definer set search_path='' as $$
  update mp_marketplace.oauth o set consumido_em=clock_timestamp()
  where o.estado_hash=p_hash and o.consumido_em is null and o.expira_em>clock_timestamp()
   and exists(select 1 from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id
    where f.id=o.formando_id and f.auth_user_id=o.usuario_id and f.arquivado_em is null
    and s.id=o.sessao_id and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()))
  returning o.verificador
$$;

create function public.mp_marketplace_finalizar_conta(p_hash text,p_vendedor text,p_access text,p_refresh text,p_expira timestamptz,p_pix boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare o mp_marketplace.oauth%rowtype; c mp_marketplace.conexoes%rowtype; v_secret uuid; v_json text;
begin
  select * into o from mp_marketplace.oauth where estado_hash=p_hash and consumido_em is not null
    and finalizado_em is null and expira_em>clock_timestamp() for update;
  if not found or p_vendedor !~ '^[1-9][0-9]{0,14}$' or p_access !~ '^APP_USR-\S+$'
    or coalesce(length(p_refresh),0)<1 or p_expira<=clock_timestamp() or p_pix is null then return false; end if;
  perform 1 from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id
    where f.id=o.formando_id and f.auth_user_id=o.usuario_id and f.arquivado_em is null and s.id=o.sessao_id
    and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) for update of f;
  if not found then return false; end if;
  select * into c from mp_marketplace.conexoes where formando_id=o.formando_id for update;
  -- Não trocar silenciosamente o destinatário de uma conexão existente.
  if found and c.vendedor_id<>p_vendedor then return false; end if;
  if exists(select 1 from mp_marketplace.conexoes where vendedor_id=p_vendedor and formando_id<>o.formando_id) then return false; end if;
  v_json:=jsonb_build_object('access_token',p_access,'refresh_token',p_refresh)::text;
  if c.segredo_id is null then
    v_secret:=vault.create_secret(v_json);
  else
    v_secret:=c.segredo_id;
    perform vault.update_secret(v_secret,v_json);
  end if;
  insert into mp_marketplace.conexoes(formando_id,vendedor_id,segredo_id,expira_em,pix_disponivel,ativo)
    values(o.formando_id,p_vendedor,v_secret,p_expira,p_pix,true)
    on conflict(formando_id) do update set expira_em=excluded.expira_em,pix_disponivel=excluded.pix_disponivel,ativo=true,atualizado_em=clock_timestamp();
  update mp_marketplace.oauth set finalizado_em=clock_timestamp(),verificador=repeat('0',43) where estado_hash=p_hash;
  return true;
end $$;

create function public.mp_marketplace_desconectar() returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=public.pix_direto_meu_formando();
  update mp_marketplace.conexoes set ativo=false,atualizado_em=clock_timestamp() where formando_id=v_id;
  update mp_marketplace.oauth set expira_em=clock_timestamp() where formando_id=v_id and finalizado_em is null and expira_em>clock_timestamp();
  return true;
end $$;

revoke all on function public.mp_marketplace_status(),public.mp_marketplace_iniciar_conta(text,text),public.mp_marketplace_desconectar() from public,anon,authenticated;
grant execute on function public.mp_marketplace_status(),public.mp_marketplace_iniciar_conta(text,text),public.mp_marketplace_desconectar() to authenticated;
revoke all on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean) to service_role;
commit;
