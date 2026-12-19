create or replace function public.pix091_validar_aceite(p_termos text,p_privacidade text,p_aceite boolean)
returns void language plpgsql immutable set search_path='' as $$
begin
 if p_termos is distinct from '1.2' or p_privacidade is distinct from '1.2' or p_aceite is distinct from true then
 raise exception 'PIX_ACEITE_LEGAL_OBRIGATORIO' using errcode='22023';
 end if;
end $$;
create or replace function public.pix091_formando_aceitou(p_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.aceites_legais_formandos a where a.formando_id=p_id and a.termos_versao='1.2' and a.privacidade_versao='1.2' and a.maior_de_idade_declarado)
$$;