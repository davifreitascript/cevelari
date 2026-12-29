begin;
do $$
declare a record; b record;
begin
 insert into mp_orders_teste.orders(order_id,referencia) values('ORDTESTE9123','teste_9123'),('ORDTESTE9124','teste_9124');
 if public.mp_teste_receber_evento('evento-9123','ORDTESTE9123') is distinct from true then raise exception 'inserção falhou'; end if;
 if public.mp_teste_receber_evento('evento-9123','ORDTESTE9123') is distinct from true then raise exception 'duplicação falhou'; end if;
 if public.mp_teste_receber_evento('evento-9123','ORDTESTE9124') is distinct from false then raise exception 'conflito não detectado'; end if;
 if (select count(*) from mp_orders_teste.eventos where evento_id='evento-9123') <> 1 then raise exception 'registro duplicado'; end if;
 select * into a from public.mp_teste_reivindicar_evento();
 if a.evento_id <> 'evento-9123' then raise exception 'reivindicação falhou'; end if;
 if public.mp_teste_finalizar_evento(a.evento_id, pg_catalog.gen_random_uuid(), true) is distinct from false then raise exception 'tentativa inválida aceita'; end if;
 if public.mp_teste_finalizar_evento(a.evento_id, a.tentativa, false) is distinct from true then raise exception 'reenvio falhou'; end if;
 select * into b from public.mp_teste_reivindicar_evento();
 if b.tentativa = a.tentativa then raise exception 'tentativa repetida'; end if;
 if public.mp_teste_finalizar_evento(b.evento_id, b.tentativa, true) is distinct from true then raise exception 'finalização falhou'; end if;
 if public.mp_teste_finalizar_evento(a.evento_id, a.tentativa, true) is distinct from false then raise exception 'tentativa antiga aceita'; end if;
end $$;
rollback;
