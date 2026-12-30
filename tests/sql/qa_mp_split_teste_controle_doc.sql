-- Uma única cobrança de controle, somente no projeto isolado de teste.
create table mp_split_teste.pagamento_controle_doc (
 referencia text primary key check (referencia='celevari-teste-controle-doc-1'),
 vendedor_id text not null references mp_split_teste.conexoes(vendedor_id),
 idempotencia uuid not null default pg_catalog.gen_random_uuid(),
 pagamento_id text,
 criado_em timestamptz not null default pg_catalog.now()
);
alter table mp_split_teste.pagamento_controle_doc enable row level security;
revoke all on mp_split_teste.pagamento_controle_doc from public,anon,authenticated,service_role;

create function public.mp_split_teste_reservar_controle_doc()
returns table(vendedor_id text,idempotencia uuid,pagamento_id text,access_token text)
language plpgsql security definer set search_path='' as $$
declare c mp_split_teste.conexoes%rowtype; p mp_split_teste.pagamento_controle_doc%rowtype; v_token text;
begin
 if (select count(*) from mp_split_teste.conexoes) <> 1 then return; end if;
 select * into c from mp_split_teste.conexoes limit 1;
 if c.expira_em <= pg_catalog.clock_timestamp()+interval '5 minutes' then return; end if;
 insert into mp_split_teste.pagamento_controle_doc(referencia,vendedor_id)
 values('celevari-teste-controle-doc-1',c.vendedor_id) on conflict do nothing;
 select * into p from mp_split_teste.pagamento_controle_doc where referencia='celevari-teste-controle-doc-1';
 if p.vendedor_id<>c.vendedor_id or (p.pagamento_id is null and p.criado_em<pg_catalog.clock_timestamp()-interval '22 hours') then return; end if;
 select decrypted_secret::jsonb->>'access_token' into v_token from vault.decrypted_secrets where id=c.segredo_id;
 if v_token is null or v_token !~ '^TEST-[^[:space:]]+$' then return; end if;
 return query select p.vendedor_id,p.idempotencia,p.pagamento_id,v_token;
end $$;

create function public.mp_split_teste_salvar_controle_doc(p_idempotencia uuid,p_pagamento_id text)
returns boolean language plpgsql security definer set search_path='' as $$
declare p mp_split_teste.pagamento_controle_doc%rowtype;
begin
 if p_pagamento_id is null or p_pagamento_id !~ '^[1-9][0-9]{0,14}$' then return false; end if;
 select * into p from mp_split_teste.pagamento_controle_doc where referencia='celevari-teste-controle-doc-1' for update;
 if not found or p.idempotencia is distinct from p_idempotencia then return false; end if;
 if p.pagamento_id is not null then return p.pagamento_id=p_pagamento_id; end if;
 update mp_split_teste.pagamento_controle_doc set pagamento_id=p_pagamento_id where referencia=p.referencia;
 return true;
end $$;
revoke all on function public.mp_split_teste_reservar_controle_doc() from public,anon,authenticated;
revoke all on function public.mp_split_teste_salvar_controle_doc(uuid,text) from public,anon,authenticated;
grant execute on function public.mp_split_teste_reservar_controle_doc() to service_role;
grant execute on function public.mp_split_teste_salvar_controle_doc(uuid,text) to service_role;