-- Diagnóstico pontual somente no projeto isolado de testes.
create table if not exists mp_split_teste.diagnostico_autorizacoes(
 hash bytea primary key,
 expira_em timestamptz not null
);
alter table mp_split_teste.diagnostico_autorizacoes enable row level security;
revoke all on mp_split_teste.diagnostico_autorizacoes from public,anon,authenticated,service_role;
create or replace function public.mp_split_teste_consumir_diagnostico(p_token text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
 delete from mp_split_teste.diagnostico_autorizacoes
 where hash=extensions.digest(p_token,'sha256') and expira_em>pg_catalog.clock_timestamp();
 get diagnostics n=row_count;
 return n=1;
end $$;
revoke all on function public.mp_split_teste_consumir_diagnostico(text) from public,anon,authenticated;
grant execute on function public.mp_split_teste_consumir_diagnostico(text) to service_role;