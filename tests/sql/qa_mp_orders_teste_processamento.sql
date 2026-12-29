create table mp_orders_teste.orders (
  order_id text primary key check (order_id ~ '^ORD[A-Za-z0-9_-]{1,100}$'),
  referencia text not null unique check (referencia ~ '^[A-Za-z0-9_-]{1,64}$'),
  criada_em timestamptz not null default now(),
  unique(order_id, referencia)
);
alter table mp_orders_teste.orders enable row level security;
revoke all on mp_orders_teste.orders from public, anon, authenticated;
grant select,insert on mp_orders_teste.orders to service_role;
alter table mp_orders_teste.eventos add constraint mp_orders_teste_eventos_order_fk foreign key (order_id,referencia) references mp_orders_teste.orders(order_id,referencia);

create function public.mp_teste_receber_evento(p_evento_id text, p_order_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_referencia text; v_order_existente text;
begin
 select referencia into v_referencia from mp_orders_teste.orders where order_id=p_order_id;
 if v_referencia is null then return false; end if;
 insert into mp_orders_teste.eventos(evento_id, order_id, referencia)
 values(p_evento_id, p_order_id, v_referencia) on conflict(evento_id) do nothing;
 select order_id into v_order_existente from mp_orders_teste.eventos where evento_id=p_evento_id;
 return v_order_existente=p_order_id;
end $$;

create function public.mp_teste_reivindicar_evento()
returns table(evento_id text, order_id text, referencia text, tentativa uuid)
language sql security definer set search_path = '' as $$
 update mp_orders_teste.eventos e
 set estado='processando', tentativa=pg_catalog.gen_random_uuid(),
     bloqueado_ate=pg_catalog.now()+interval '2 minutes', atualizado_em=pg_catalog.now()
 where e.evento_id=(
   select q.evento_id from mp_orders_teste.eventos q
   where q.estado='pendente' or (q.estado='processando' and q.bloqueado_ate < pg_catalog.now())
   order by q.criado_em for update skip locked limit 1
 )
 returning e.evento_id,e.order_id,e.referencia,e.tentativa
$$;

create function public.mp_teste_finalizar_evento(p_evento_id text, p_tentativa uuid, p_concluido boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_alterado integer;
begin
 if p_concluido is null then return false; end if;
 update mp_orders_teste.eventos set estado=case when p_concluido then 'concluido' else 'pendente' end,
 tentativa=null, bloqueado_ate=null, atualizado_em=pg_catalog.now()
 where evento_id=p_evento_id and tentativa=p_tentativa and estado='processando'
   and bloqueado_ate>=pg_catalog.now();
 get diagnostics v_alterado = row_count;
 return v_alterado=1;
end $$;
revoke all on function public.mp_teste_receber_evento(text,text) from public, anon, authenticated;
revoke all on function public.mp_teste_reivindicar_evento() from public, anon, authenticated;
revoke all on function public.mp_teste_finalizar_evento(text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.mp_teste_receber_evento(text,text) to service_role;
grant execute on function public.mp_teste_reivindicar_evento() to service_role;
grant execute on function public.mp_teste_finalizar_evento(text,uuid,boolean) to service_role;
