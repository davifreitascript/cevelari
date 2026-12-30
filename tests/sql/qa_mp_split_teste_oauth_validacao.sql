begin;
do $$ declare n integer; begin
 if not public.mp_split_teste_guardar_oauth(repeat('x',43),repeat('y',43),'123') then raise exception 'nao guardou'; end if;
 if public.mp_split_teste_guardar_oauth(repeat('x',43),repeat('y',43),'123') then raise exception 'reutilizacao aceita'; end if;
 if public.mp_split_teste_guardar_oauth('invalido',repeat('y',43),'123') then raise exception 'estado invalido aceito'; end if;
 select count(*) into n from public.mp_split_teste_consumir_oauth(repeat('x',43)) where vendedor_id='123' and verificador=repeat('y',43);
 if n<>1 then raise exception 'consumo falhou'; end if;
 select count(*) into n from public.mp_split_teste_consumir_oauth(repeat('x',43));
 if n<>0 then raise exception 'repeticao aceita'; end if;
 insert into mp_split_teste.oauth_tentativas values(extensions.digest(repeat('z',43),'sha256'),repeat('y',43),'123',clock_timestamp()-interval '1 second');
 select count(*) into n from public.mp_split_teste_consumir_oauth(repeat('z',43));
 if n<>0 then raise exception 'estado expirado aceito'; end if;
end $$;
rollback;