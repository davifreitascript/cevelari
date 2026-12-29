-- Teste isolado: uma única referência ligada ao e-mail fictício do comprador.
create table mp_split_teste.pagamento_comprador (
 referencia text primary key check (referencia='celevari-teste-comprador-1'),
 vendedor_id text not null references mp_split_teste.conexoes(vendedor_id),
 comprador_email text not null,
 idempotencia uuid not null default pg_catalog.gen_random_uuid(),
 pagamento_id text,
 criado_em timestamptz not null default pg_catalog.now()
);
alter table mp_split_teste.pagamento_comprador enable row level security;
revoke all on mp_split_teste.pagamento_comprador from public,anon,authenticated,service_role;

create function public.mp_split_teste_reservar_comprador(p_email text)
returns table(vendedor_id text,comprador_email text,idempotencia uuid,pagamento_id text,access_token text)
language plpgsql security definer set search_path='' as $$
declare c mp_split_teste.conexoes%rowtype; p mp_split_teste.pagamento_comprador%rowtype; v_token text; v_email text;
begin
 if p_email is null or p_email !~* '^[a-z0-9._%+-]{1,64}@testuser[.]com$' then return; end if;
 if (select count(*) from mp_split_teste.conexoes)<>1 then return; end if;
 select * into c from mp_split_teste.conexoes limit 1;
 if c.expira_em<=pg_catalog.clock_timestamp()+interval '5 minutes' then return; end if;
 v_email:=pg_catalog.lower(p_email);
 insert into mp_split_teste.pagamento_comprador(referencia,vendedor_id,comprador_email)
 values('celevari-teste-comprador-1',c.vendedor_id,v_email) on conflict do nothing;
 select * into p from mp_split_teste.pagamento_comprador where referencia='celevari-teste-comprador-1';
 if p.vendedor_id<>c.vendedor_id or p.comprador_email<>v_email or
   (p.pagamento_id is null and p.criado_em<pg_catalog.clock_timestamp()-interval '22 hours') then return; end if;
 select decrypted_secret::jsonb->>'access_token' into v_token from vault.decrypted_secrets where id=c.segredo_id;
 if v_token is null or v_token !~ '^TEST-[^[:space:]]+$' then return; end if;
 return query select p.vendedor_id,p.comprador_email,p.idempotencia,p.pagamento_id,v_token;
end $$;
create function public.mp_split_teste_salvar_comprador(p_idempotencia uuid,p_pagamento_id text)
returns boolean language plpgsql security definer set search_path='' as $$
declare p mp_split_teste.pagamento_comprador%rowtype;
begin
 if p_pagamento_id is null or p_pagamento_id !~ '^[1-9][0-9]{0,14}$' then return false; end if;
 select * into p from mp_split_teste.pagamento_comprador where referencia='celevari-teste-comprador-1' for update;
 if not found or p.idempotencia is distinct from p_idempotencia then return false; end if;
 if p.pagamento_id is not null then return p.pagamento_id=p_pagamento_id; end if;
 update mp_split_teste.pagamento_comprador set pagamento_id=p_pagamento_id where referencia=p.referencia;
 return true;
end $$;
revoke all on function public.mp_split_teste_reservar_comprador(text) from public,anon,authenticated;
revoke all on function public.mp_split_teste_salvar_comprador(uuid,text) from public,anon,authenticated;
grant execute on function public.mp_split_teste_reservar_comprador(text) to service_role;
grant execute on function public.mp_split_teste_salvar_comprador(uuid,text) to service_role;