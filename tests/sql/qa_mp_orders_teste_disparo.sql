create function mp_orders_teste.disparar_processador_agendado()
returns boolean language plpgsql security definer set search_path='' as $$
declare v_secret text; v_quantidade integer;
begin
 if not exists (select 1 from mp_orders_teste.eventos
   where estado='pendente' or (estado='processando' and bloqueado_ate < pg_catalog.now())) then return false; end if;
 select count(*), min(decrypted_secret) into v_quantidade,v_secret
 from vault.decrypted_secrets where name='mp_orders_teste_cron_secret';
 if v_quantidade <> 1 or v_secret is null or length(v_secret)<32 then return false; end if;
 perform net.http_post(
  url := 'https://lutsejvjiinjvzgrjtrw.supabase.co/functions/v1/mp-orders-teste-worker',
  headers := pg_catalog.jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_secret),
  body := '{}'::jsonb, timeout_milliseconds := 15000
 );
 return true;
end $$;
revoke all on function mp_orders_teste.disparar_processador_agendado() from public, anon, authenticated, service_role;
