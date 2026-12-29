begin;
do $$ declare n integer; begin
 if not public.mp_split_teste_guardar_oauth_conta(repeat('a',43),repeat('b',43),'123') then raise exception 'estado nao guardado'; end if;
 select count(*) into n from public.mp_split_teste_consumir_oauth_conta(repeat('a',43));
 if n<>1 then raise exception 'estado nao consumido'; end if;
 select count(*) into n from public.mp_split_teste_consumir_oauth_conta(repeat('a',43));
 if n<>0 then raise exception 'estado repetido'; end if;
 if public.mp_split_teste_salvar_conta_ficticia('123','TEST-ficticio','refresh-ficticio',clock_timestamp()+interval '1 day') then raise exception 'token errado aceito'; end if;
 if not public.mp_split_teste_salvar_conta_ficticia('123','APP_USR-ficticio','refresh-ficticio',clock_timestamp()+interval '1 day') then raise exception 'cofre nao gravou'; end if;
end $$;
rollback;