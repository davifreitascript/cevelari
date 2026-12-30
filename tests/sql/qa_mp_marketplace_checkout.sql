-- Aplicar somente após qa_mp_marketplace_onboarding.sql no projeto isolado.
begin;
create table mp_marketplace.config (
 id boolean primary key default true check(id),
 percentual_comissao numeric(5,2) not null default 5 check(percentual_comissao between 3 and 7)
);
insert into mp_marketplace.config(id) values(true);
alter table mp_marketplace.config enable row level security;
revoke all on mp_marketplace.config from public,anon,authenticated;
create table mp_marketplace.pagamentos (
  id uuid primary key,
  presente_id uuid not null references public.presentes(id),
  formando_id uuid not null references public.formandos(id),
  vendedor_id text not null,
  segredo_id uuid not null,
  token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$'),
  valor_centavos integer not null check(valor_centavos between 500 and 500000),
  comissao_centavos integer not null check(comissao_centavos>0 and comissao_centavos<valor_centavos),
  nome text not null check(length(nome) between 1 and 120),
  status text not null default 'em_processamento' check(status in ('em_processamento','aguardando_pagamento','pago','cancelado','reembolsado','expirado')),
  pagamento_id text unique,
  qr_code text,
  expira_em timestamptz,
  criado_em timestamptz not null default clock_timestamp()
);
alter table mp_marketplace.pagamentos enable row level security;
revoke all on mp_marketplace.pagamentos from public,anon,authenticated;

create function public.mp_marketplace_reservar(p_id uuid,p_presente uuid,p_hash text,p_nome text,p_valor integer)
returns table(vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare p public.presentes%rowtype; c mp_marketplace.conexoes%rowtype; v_fee integer; v_total numeric;
begin
 if p_hash !~ '^[0-9a-f]{64}$' or p_valor not between 500 and 500000 or length(trim(p_nome)) not between 1 and 120 then return; end if;
 select pr.* into p from public.presentes pr join public.formandos f on f.id=pr.formando_id
   where pr.id=p_presente and pr.ativo and f.publicado and f.arquivado_em is null and pr.valor_meta>0 for update of pr;
 if not found then return; end if;
 select * into c from mp_marketplace.conexoes mc where mc.formando_id=p.formando_id and mc.ativo and mc.pix_disponivel and mc.expira_em>clock_timestamp()+interval '15 minutes' for share;
 if not found then return; end if;
 -- A chave de idempotência existente nunca autoriza outro POST.
 if exists(select 1 from mp_marketplace.pagamentos x where x.id=p_id) then return; end if;
 select coalesce(sum(x.valor_centavos),0) into v_total from mp_marketplace.pagamentos x
   where x.presente_id=p_presente and x.status in ('em_processamento','aguardando_pagamento','pago');
 if v_total+p_valor>p.valor_meta*100 then return; end if;
 select round(p_valor*percentual_comissao/100)::integer into v_fee from mp_marketplace.config where id and percentual_comissao between 3 and 7;
 if v_fee is null or v_fee<1 then return; end if;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome)
 values(p_id,p_presente,p.formando_id,c.vendedor_id,c.segredo_id,p_hash,p_valor,v_fee,trim(p_nome));
 return query select c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;

create function public.mp_marketplace_registrar(p_id uuid,p_payment text,p_qr text,p_expira timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_payment !~ '^[1-9][0-9]{0,14}$' or length(p_qr) not between 1 and 2048 or p_expira<=clock_timestamp() then return false; end if;
 update mp_marketplace.pagamentos set pagamento_id=p_payment,qr_code=p_qr,expira_em=p_expira,status='aguardando_pagamento'
 where id=p_id and status='em_processamento' and pagamento_id is null;
 return found;
end $$;

create function public.mp_marketplace_consultar(p_id uuid,p_hash text) returns table(id uuid,status text,valor_centavos integer,comissao_centavos integer,pagamento_id text,vendedor_id text,access_token text,qr_code text,expira_em timestamptz,presente_titulo text,formando_nome text)
language sql security definer set search_path='' as $$
 select x.id,x.status,x.valor_centavos,x.comissao_centavos,x.pagamento_id,x.vendedor_id,
 (s.decrypted_secret::jsonb)->>'access_token',x.qr_code,x.expira_em,p.titulo,f.nome
 from mp_marketplace.pagamentos x join public.presentes p on p.id=x.presente_id join public.formandos f on f.id=x.formando_id
 join vault.decrypted_secrets s on s.id=x.segredo_id where x.id=p_id and x.token_hash=p_hash
$$;
create function public.mp_marketplace_atualizar_status(p_id uuid,p_payment text,p_status text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('pago','cancelado','reembolsado','expirado') then return false; end if;
 update mp_marketplace.pagamentos set status=p_status
 where id=p_id and pagamento_id=p_payment and (status='aguardando_pagamento' or (status='pago' and p_status='reembolsado') or status=p_status);
 return found;
end $$;

revoke all on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer),public.mp_marketplace_registrar(uuid,text,text,timestamptz),public.mp_marketplace_consultar(uuid,text),public.mp_marketplace_atualizar_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer),public.mp_marketplace_registrar(uuid,text,text,timestamptz),public.mp_marketplace_consultar(uuid,text),public.mp_marketplace_atualizar_status(uuid,text,text) to service_role;
create function public.mp_marketplace_disponibilidade(p_presente uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.presentes p join public.formandos f on f.id=p.formando_id
 join mp_marketplace.conexoes c on c.formando_id=f.id where p.id=p_presente and p.ativo and f.publicado
 and f.arquivado_em is null and c.ativo and c.pix_disponivel and c.expira_em>now()+interval '15 minutes')
$$;
revoke all on function public.mp_marketplace_disponibilidade(uuid) from public,anon,authenticated;
grant execute on function public.mp_marketplace_disponibilidade(uuid) to service_role;
commit;
