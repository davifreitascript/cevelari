-- Laboratório de teste; não usar em produção.
create table mp_split_teste.conexoes_conta_ficticia (
 vendedor_id text primary key,
 segredo_id uuid not null references vault.secrets(id),
 expira_em timestamptz not null
);
alter table mp_split_teste.conexoes_conta_ficticia enable row level security;
revoke all on mp_split_teste.conexoes_conta_ficticia from public,anon,authenticated,service_role;

create function public.mp_split_teste_salvar_conta_ficticia(p_vendedor_id text,p_access_token text,p_refresh_token text,p_expira_em timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_nome text; v_dados text;
begin
 if p_vendedor_id is null or p_vendedor_id !~ '^[1-9][0-9]{0,14}$' or
    p_access_token is null or p_access_token !~ '^APP_USR-[^[:space:]]+$' or length(p_access_token) < 1 or length(p_access_token) > 2048 or
    p_refresh_token is null or length(p_refresh_token) < 1 or length(p_refresh_token) > 2048 or
    p_expira_em is null or p_expira_em <= pg_catalog.clock_timestamp() or p_expira_em > pg_catalog.clock_timestamp() + interval '366 days'
 then return false; end if;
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
revoke all on function public.mp_split_teste_salvar_conta_ficticia(text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.mp_split_teste_salvar_conta_ficticia(text,text,text,timestamptz) to service_role;