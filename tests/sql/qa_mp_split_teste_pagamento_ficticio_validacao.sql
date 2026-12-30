begin;
do $$ declare a record;b record;n integer; vendedor text; begin
 select vendedor_id into strict vendedor from mp_split_teste.conexoes;
 if not public.mp_split_teste_salvar_conta_ficticia(vendedor,'APP_USR-ficticio','refresh-ficticio',clock_timestamp()+interval '1 day') then raise exception 'cofre falhou'; end if;
 select * into a from public.mp_split_teste_reservar_pagamento_ficticio('test_payer_123@testuser.com');
 select * into b from public.mp_split_teste_reservar_pagamento_ficticio('TEST_PAYER_123@testuser.com');
 if a.idempotencia is null or a.access_token not like 'APP_USR-%' or a.idempotencia is distinct from b.idempotencia then raise exception 'reserva invalida'; end if;
 select count(*) into n from public.mp_split_teste_reservar_pagamento_ficticio('outro@testuser.com');
 if n<>0 then raise exception 'comprador alterado'; end if;
 if public.mp_split_teste_salvar_pagamento_ficticio(pg_catalog.gen_random_uuid(),'456') then raise exception 'chave incorreta aceita'; end if;
 if not public.mp_split_teste_salvar_pagamento_ficticio(a.idempotencia,'456') then raise exception 'salvamento falhou'; end if;
 if public.mp_split_teste_salvar_pagamento_ficticio(a.idempotencia,'789') then raise exception 'duplicidade aceita'; end if;
end $$;
rollback;