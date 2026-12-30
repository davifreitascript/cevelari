create or replace function public.mp_split_teste_guardar_oauth_conta(p_estado text,p_verificador text,p_vendedor_id text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_estado is null or p_estado !~ '^[A-Za-z0-9_-]{43}$'
 or p_verificador is null or p_verificador !~ '^[A-Za-z0-9_-]{43}$'
 or p_vendedor_id is null or p_vendedor_id !~ '^[1-9][0-9]{0,14}$' then return false; end if;
 if (select count(*) from mp_split_teste.conexoes)<>1 or not exists(select 1 from mp_split_teste.conexoes c where c.vendedor_id=p_vendedor_id) then return false; end if;
 delete from mp_split_teste.oauth_conta_ficticia where expira_em <= pg_catalog.clock_timestamp();
 insert into mp_split_teste.oauth_conta_ficticia values(
   extensions.digest(p_estado,'sha256'),p_verificador,p_vendedor_id,pg_catalog.clock_timestamp()+interval '10 minutes')
 on conflict do nothing;
 return found;
end $$;


create or replace function public.mp_split_teste_salvar_conta_ficticia(p_vendedor_id text,p_access_token text,p_refresh_token text,p_expira_em timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_nome text; v_dados text;
begin
 if p_vendedor_id is null or p_vendedor_id !~ '^[1-9][0-9]{0,14}$' or
    p_access_token is null or p_access_token !~ '^APP_USR-[^[:space:]]+$' or length(p_access_token) < 1 or length(p_access_token) > 2048 or
    p_refresh_token is null or length(p_refresh_token) < 1 or length(p_refresh_token) > 2048 or
    p_expira_em is null or p_expira_em <= pg_catalog.clock_timestamp() or p_expira_em > pg_catalog.clock_timestamp() + interval '366 days'
 then return false; end if;
 if (select count(*) from mp_split_teste.conexoes)<>1 or not exists(select 1 from mp_split_teste.conexoes c where c.vendedor_id=p_vendedor_id) then return false; end if;
 v_nome := 'mp_split_teste_conta_ficticia_' || p_vendedor_id;
 v_dados := pg_catalog.jsonb_build_object('access_token',p_access_token,'refresh_token',p_refresh_token)::text;
 select segredo_id into v_id from mp_split_teste.conexoes_conta_ficticia where vendedor_id=p_vendedor_id for update;
 if v_id is null then
   v_id := vault.create_secret(v_dados,v_nome,'Credenciais OAuth de usuario ficticio verificado');
   insert into mp_split_teste.conexoes_conta_ficticia(vendedor_id,segredo_id,expira_em) values(p_vendedor_id,v_id,p_expira_em);
 else
   perform vault.update_secret(v_id,v_dados,v_nome,'Credenciais OAuth de usuario ficticio verificado');
   update mp_split_teste.conexoes_conta_ficticia set expira_em=p_expira_em where vendedor_id=p_vendedor_id;
 end if;
 return true;
end $$;

create or replace function public.mp_split_teste_reservar_pagamento_ficticio(p_email text)
returns table(vendedor_id text,comprador_email text,idempotencia uuid,pagamento_id text,access_token text)
language plpgsql security definer set search_path='' as $$
declare c mp_split_teste.conexoes_conta_ficticia%rowtype; p mp_split_teste.pagamento_conta_ficticia%rowtype; v_token text; v_email text;
begin
 if p_email is null or p_email !~* '^[a-z0-9._%+-]{1,64}@testuser[.]com$' then return; end if;
 if (select count(*) from mp_split_teste.conexoes)<>1 then return; end if;
 select cf.* into c from mp_split_teste.conexoes_conta_ficticia cf join mp_split_teste.conexoes original on original.vendedor_id=cf.vendedor_id;
 if not found then return; end if;
 if c.expira_em<=pg_catalog.clock_timestamp()+interval '5 minutes' then return; end if;
 v_email:=pg_catalog.lower(p_email);
 insert into mp_split_teste.pagamento_conta_ficticia(referencia,vendedor_id,comprador_email)
 values('celevari-teste-conta-ficticia-1',c.vendedor_id,v_email) on conflict do nothing;
 select * into p from mp_split_teste.pagamento_conta_ficticia where referencia='celevari-teste-conta-ficticia-1';
 if p.vendedor_id<>c.vendedor_id or p.comprador_email<>v_email or
   (p.pagamento_id is null and p.criado_em<pg_catalog.clock_timestamp()-interval '22 hours') then return; end if;
 select decrypted_secret::jsonb->>'access_token' into v_token from vault.decrypted_secrets where id=c.segredo_id;
 if v_token is null or v_token !~ '^APP_USR-[^[:space:]]+$' then return; end if;
 return query select p.vendedor_id,p.comprador_email,p.idempotencia,p.pagamento_id,v_token;
end $$;
