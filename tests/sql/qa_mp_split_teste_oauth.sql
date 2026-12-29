-- Ambiente de laboratório isolado; não aplicar à produção.
create schema if not exists mp_split_teste;
revoke all on schema mp_split_teste from public, anon, authenticated, service_role;
create table mp_split_teste.oauth_tentativas (
 estado_hash bytea primary key,
 verificador text not null,
 vendedor_id text not null,
 expira_em timestamptz not null
);
alter table mp_split_teste.oauth_tentativas enable row level security;
revoke all on mp_split_teste.oauth_tentativas from public, anon, authenticated, service_role;

create function public.mp_split_teste_guardar_oauth(p_estado text,p_verificador text,p_vendedor_id text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_estado is null or p_estado !~ '^[A-Za-z0-9_-]{43}$'
 or p_verificador is null or p_verificador !~ '^[A-Za-z0-9_-]{43}$'
 or p_vendedor_id is null or p_vendedor_id !~ '^[1-9][0-9]{0,14}$' then return false; end if;
 delete from mp_split_teste.oauth_tentativas where expira_em <= pg_catalog.clock_timestamp();
 insert into mp_split_teste.oauth_tentativas values(
   extensions.digest(p_estado,'sha256'),p_verificador,p_vendedor_id,pg_catalog.clock_timestamp()+interval '10 minutes')
 on conflict do nothing;
 return found;
end $$;

create function public.mp_split_teste_consumir_oauth(p_estado text)
returns table(verificador text, vendedor_id text)
language plpgsql security definer set search_path='' as $$
begin
 if p_estado is null or p_estado !~ '^[A-Za-z0-9_-]{43}$' then return; end if;
 return query delete from mp_split_teste.oauth_tentativas t
 where t.estado_hash=extensions.digest(p_estado,'sha256') and t.expira_em > pg_catalog.clock_timestamp()
 returning t.verificador,t.vendedor_id;
end $$;
revoke all on function public.mp_split_teste_guardar_oauth(text,text,text) from public,anon,authenticated;
revoke all on function public.mp_split_teste_consumir_oauth(text) from public,anon,authenticated;
grant execute on function public.mp_split_teste_guardar_oauth(text,text,text) to service_role;
grant execute on function public.mp_split_teste_consumir_oauth(text) to service_role;