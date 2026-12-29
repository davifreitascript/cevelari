begin;
do $$ declare a record;b record;n integer;begin
 select * into a from public.mp_split_teste_reservar_comprador('test_payer_123@testuser.com');
 select * into b from public.mp_split_teste_reservar_comprador('TEST_PAYER_123@testuser.com');
 if a.idempotencia is null or a.access_token not like 'TEST-%' or a.idempotencia is distinct from b.idempotencia then raise exception 'reserva invalida'; end if;
 select count(*) into n from public.mp_split_teste_reservar_comprador('outro@testuser.com');
 if n<>0 then raise exception 'comprador alterado'; end if;
 select count(*) into n from public.mp_split_teste_reservar_comprador('pessoa@example.com');
 if n<>0 then raise exception 'email externo aceito'; end if;
 if public.mp_split_teste_salvar_comprador(pg_catalog.gen_random_uuid(),'456') then raise exception 'chave incorreta aceita'; end if;
 if not public.mp_split_teste_salvar_comprador(a.idempotencia,'456') then raise exception 'salvamento falhou'; end if;
 if public.mp_split_teste_salvar_comprador(a.idempotencia,'789') then raise exception 'duplicidade aceita'; end if;
end $$;
rollback;