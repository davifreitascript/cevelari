-- Diagnóstico restrito ao servidor; somente uma conta conectada para o piloto.
begin;
create function public.mp_marketplace_diagnostico_pix() returns table(vendedor_id text,access_token text)
language sql security definer set search_path='' as $$
 select c.vendedor_id,(v.decrypted_secret::jsonb)->>'access_token'
 from mp_marketplace.conexoes c join vault.decrypted_secrets v on v.id=c.segredo_id
 where c.ativo and not c.reautorizacao_necessaria and c.expira_em>now()+interval '15 minutes'
 and (select count(*) from mp_marketplace.conexoes where ativo)=1
$$;
revoke all on function public.mp_marketplace_diagnostico_pix() from public,anon,authenticated;
grant execute on function public.mp_marketplace_diagnostico_pix() to service_role;
commit;
