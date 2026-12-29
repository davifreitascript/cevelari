create schema if not exists mp_orders_teste;
revoke all on schema mp_orders_teste from public, anon, authenticated;
create table mp_orders_teste.eventos (
  evento_id text primary key check (length(evento_id) between 1 and 128),
  order_id text not null check (order_id ~ '^ORD[A-Za-z0-9_-]{1,100}$'),
  referencia text not null check (referencia ~ '^[A-Za-z0-9_-]{1,64}$'),
  estado text not null default 'pendente' check (estado in ('pendente','processando','concluido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  tentativa uuid,
  bloqueado_ate timestamptz,
  check ((estado = 'processando') = (tentativa is not null and bloqueado_ate is not null))
);
alter table mp_orders_teste.eventos enable row level security;
revoke all on mp_orders_teste.eventos from public, anon, authenticated;
grant usage on schema mp_orders_teste to service_role;
grant select,insert,update on mp_orders_teste.eventos to service_role;
comment on table mp_orders_teste.eventos is 'Somente para testes isolados. Armazenar apenas notificações já verificadas; nenhuma confirmação de pagamento.';
