begin;
do $$ declare a record; b record; begin
 select * into a from public.mp_split_teste_reservar_controle_doc();
 select * into b from public.mp_split_teste_reservar_controle_doc();
 if a.idempotencia is null or a.access_token not like 'TEST-%' or a.idempotencia is distinct from b.idempotencia then raise exception 'reserva invalida'; end if;
 if public.mp_split_teste_salvar_controle_doc(pg_catalog.gen_random_uuid(),'456') then raise exception 'chave invalida aceita'; end if;
 if not public.mp_split_teste_salvar_controle_doc(a.idempotencia,'456') then raise exception 'salvamento falhou'; end if;
 if public.mp_split_teste_salvar_controle_doc(a.idempotencia,'789') then raise exception 'duplicidade aceita'; end if;
end $$;
rollback;