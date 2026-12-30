begin;
do $$ declare v_original text;v_outro text;a record;n integer;begin
 select vendedor_id into v_original from mp_split_teste.conexoes;
 v_outro:=case when v_original='1' then '2' else '1' end;
 if public.mp_split_teste_guardar_oauth_conta(repeat('c',43),repeat('d',43),v_outro) then raise exception 'autorizacao de outro vendedor aceita'; end if;
 if public.mp_split_teste_salvar_conta_ficticia(v_outro,'APP_USR-ficticio','refresh-ficticio',clock_timestamp()+interval '1 day') then raise exception 'conexao de outro vendedor aceita'; end if;
 select count(*) into n from public.mp_split_teste_reservar_pagamento_ficticio('buyer@testuser.com');
 if n<>0 then raise exception 'reserva de vendedor incorreto'; end if;
 if not public.mp_split_teste_salvar_conta_ficticia(v_original,'APP_USR-ficticio','refresh-ficticio',clock_timestamp()+interval '1 day') then raise exception 'vendedor original recusado'; end if;
 select * into a from public.mp_split_teste_reservar_pagamento_ficticio('buyer@testuser.com');
 if a.vendedor_id is distinct from v_original or a.idempotencia is null then raise exception 'reserva nao vinculada ao original'; end if;
 if not public.mp_split_teste_guardar_oauth_conta(repeat('c',43),repeat('d',43),v_original) then raise exception 'autorizacao original recusada'; end if;
end $$;
rollback;