alter table mp_orders_teste.tentativas drop constraint tentativas_referencia_check;
alter table mp_orders_teste.tentativas add constraint tentativas_referencia_check check (referencia in ('celevari-teste-orders','celevari-teste-orders-2','celevari-teste-orders-3'));
create function public.mp_teste_reservar_order_3()
returns table(referencia text,idempotencia uuid,order_id text)
language plpgsql security definer set search_path='' as $$
begin
 insert into mp_orders_teste.tentativas(referencia) values ('celevari-teste-orders-3') on conflict do nothing;
 return query select t.referencia,t.idempotencia,t.order_id from mp_orders_teste.tentativas t where t.referencia='celevari-teste-orders-3';
end $$;
create function public.mp_teste_salvar_order_3(p_idempotencia uuid,p_order_id text)
returns boolean language plpgsql security definer set search_path='' as $$
declare t mp_orders_teste.tentativas%rowtype;
begin
 select * into t from mp_orders_teste.tentativas where referencia='celevari-teste-orders-3' for update;
 if not found or t.idempotencia is distinct from p_idempotencia or p_order_id is null or p_order_id !~ '^ORD[A-Za-z0-9_-]{1,100}$' then return false; end if;
 if t.order_id is not null then return t.order_id=p_order_id; end if;
 insert into mp_orders_teste.orders(order_id,referencia) values(p_order_id,t.referencia);
 update mp_orders_teste.tentativas set order_id=p_order_id where referencia=t.referencia;
 return true;
end $$;
revoke all on function public.mp_teste_reservar_order_3() from public,anon,authenticated;
revoke all on function public.mp_teste_salvar_order_3(uuid,text) from public,anon,authenticated;
grant execute on function public.mp_teste_reservar_order_3() to service_role;
grant execute on function public.mp_teste_salvar_order_3(uuid,text) to service_role;
