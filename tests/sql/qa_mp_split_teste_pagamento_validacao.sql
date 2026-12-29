begin;
do $$ declare a record; b record; begin
 select * into a from public.mp_split_teste_reservar_pagamento();
 if a.idempotencia is null or a.access_token not like 'TEST-%' then raise exception 'reserva inválida'; end if;
 select * into b from public.mp_split_teste_reservar_pagamento();
 if a.idempotencia is distinct from b.idempotencia or a.vendedor_id is distinct from b.vendedor_id then raise exception 'reserva duplicada'; end if;
 if public.mp_split_teste_salvar_pagamento(pg_catalog.gen_random_uuid(),'123') then raise exception 'aceitou idempotência incorreta'; end if;
 if not public.mp_split_teste_salvar_pagamento(a.idempotencia,'123') then raise exception 'não registrou'; end if;
 if not public.mp_split_teste_salvar_pagamento(a.idempotencia,'123') then raise exception 'não repetiu idempotente'; end if;
 if public.mp_split_teste_salvar_pagamento(a.idempotencia,'124') then raise exception 'aceitou outro pagamento'; end if;
end $$;
rollback;