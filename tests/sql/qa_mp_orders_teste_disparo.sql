create table if not exists mp_orders_teste.autorizacoes_agendadas (
 token_hash bytea primary key,
 expira_em timestamptz not null
);
alter table mp_orders_teste.autorizacoes_agendadas enable row level security;
revoke all on mp_orders_teste.autorizacoes_agendadas from public, anon, authenticated, service_role;
create or replace function public.mp_teste_consumir_autorizacao_agendada(p_token text)
returns boolean language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
 delete from mp_orders_teste.autorizacoes_agendadas
 where token_hash=extensions.digest(p_token,'sha256') and expira_em > pg_catalog.clock_timestamp();
 get diagnostics n = row_count;
 return n = 1;
end $$;
revoke all on function public.mp_teste_consumir_autorizacao_agendada(text) from public, anon, authenticated;
grant execute on function public.mp_teste_consumir_autorizacao_agendada(text) to service_role;
create or replace function mp_orders_teste.disparar_processador_agendado()
returns boolean language plpgsql security definer set search_path='' as $$
declare v_token text;
begin
 delete from mp_orders_teste.autorizacoes_agendadas where expira_em <= pg_catalog.clock_timestamp();
 if not exists (select 1 from mp_orders_teste.eventos
  where estado='pendente' or (estado='processando' and bloqueado_ate < pg_catalog.now())) then return false; end if;
 v_token := pg_catalog.encode(extensions.gen_random_bytes(32),'hex');
 insert into mp_orders_teste.autorizacoes_agendadas(token_hash, expira_em)
 values(extensions.digest(v_token,'sha256'), pg_catalog.clock_timestamp() + interval '90 seconds');
 perform net.http_post(
  url := 'https://lutsejvjiinjvzgrjtrw.supabase.co/functions/v1/mp-orders-teste-worker',
  headers := pg_catalog.jsonb_build_object('Content-Type','application/json','X-Mp-Teste-Agendamento',v_token),
  body := '{}'::jsonb, timeout_milliseconds := 15000);
 return true;
end $$;
revoke all on function mp_orders_teste.disparar_processador_agendado() from public, anon, authenticated, service_role;
