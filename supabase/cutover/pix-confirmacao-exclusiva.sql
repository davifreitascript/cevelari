-- Executar no corte coordenado, após validar o novo fluxo.
begin;
revoke execute on function public.confirmar_pix_direto_assistido(uuid,boolean) from public,anon,authenticated,service_role;
revoke execute on function public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean) from public,anon,authenticated,service_role;
do $$
begin
if has_function_privilege('authenticated','public.confirmar_pix_direto_assistido(uuid,boolean)','execute') or has_function_privilege('authenticated','public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean)','execute') then
raise exception 'Permissões legadas ainda ativas';
end if;
end $$;
commit;
