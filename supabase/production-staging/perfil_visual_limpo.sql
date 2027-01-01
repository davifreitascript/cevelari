-- Mantém os dados históricos privados e reduz a resposta pública.
create or replace function celevari_access_private.perfil_complementos_ler(p_id uuid,p_equipe boolean,p_proprio boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare d jsonb;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) or p_id is null or p_equipe is null or p_proprio is null then
  raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';
 end if;
 if p_proprio then
  if not coalesce(celevari_access_private.perfil_complementos_titular(p_id,p_equipe),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 elsif p_equipe then
  if not exists(select 1 from celevari_access_private.perfis_admin a where a.id=p_id and a.publicado and celevari_access_private.equipe_ativa(a.user_id)) then return null;end if;
 else
  if not exists(select 1 from public.formandos f where f.id=p_id and f.publicado and f.arquivado_em is null) then return null;end if;
 end if;
 select c.dados into d from celevari_access_private.perfil_complementos c where (p_equipe and c.equipe_id=p_id) or (not p_equipe and c.formando_id=p_id);
 if d is null then return '{}'::jsonb;end if;
 if p_proprio then return d;end if;
 -- Campos ocultos não chegam ao cliente; não depender de esconder HTML.
 return jsonb_build_object('moldura',d->>'moldura')
 || case when d->'mostrar_detalhes'='true'::jsonb then jsonb_build_object('cargo',d->>'cargo','instituicao',d->>'instituicao') else '{}'::jsonb end;
end
$$;
