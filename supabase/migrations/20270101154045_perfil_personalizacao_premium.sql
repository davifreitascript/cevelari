-- Complementos opcionais de perfil. Nenhuma alteração às políticas ou aos RPCs legados.
create table celevari_access_private.perfil_complementos (
 id uuid primary key default gen_random_uuid(),
 formando_id uuid unique references public.formandos(id) on delete cascade,
 equipe_id uuid unique references celevari_access_private.perfis_admin(id) on delete cascade,
 dados jsonb not null check (jsonb_typeof(dados)='object'),
 atualizado_em timestamptz not null default now(),
 check ((formando_id is null) <> (equipe_id is null))
);
alter table celevari_access_private.perfil_complementos enable row level security;
revoke all on celevari_access_private.perfil_complementos from public,anon,authenticated;

-- Somente o titular com as mesmas permissões do editor existente pode ler campos privados ou salvar.
create function celevari_access_private.perfil_complementos_titular(p_id uuid,p_equipe boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and coalesce(celevari_access_private.acesso_site(),false)
 and case when p_equipe then coalesce(celevari_access_private.equipe_mfa(),false) and p_id=public.meu_perfil_admin_id()
 else coalesce(public.is_formando_mfa(),false) and p_id=public.meu_formando_id() end
$$;
revoke all on function celevari_access_private.perfil_complementos_titular(uuid,boolean) from public,anon,authenticated;

create function celevari_access_private.perfil_complementos_ler(p_id uuid,p_equipe boolean,p_proprio boolean)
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
 || case when d->'mostrar_detalhes'='true'::jsonb then jsonb_build_object('cargo',d->>'cargo','instituicao',d->>'instituicao','interesses',d->>'interesses','frase',d->>'frase') else '{}'::jsonb end
 || case when d->'mostrar_links'='true'::jsonb then jsonb_build_object('instagram',d->>'instagram','linkedin',d->>'linkedin','github',d->>'github','portfolio',d->>'portfolio') else '{}'::jsonb end;
end
$$;

create function celevari_access_private.perfil_complementos_salvar(p_id uuid,p_equipe boolean,p_dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d jsonb:='{}'; k text; v text; limite int; moldura text;
begin
 if p_id is null or p_equipe is null or not coalesce(celevari_access_private.perfil_complementos_titular(p_id,p_equipe),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 if p_dados is null or jsonb_typeof(p_dados)<>'object' or octet_length(p_dados::text)>5000 or p_dados - array['cargo','instituicao','interesses','frase','instagram','linkedin','github','portfolio','moldura','mostrar_detalhes','mostrar_links'] <> '{}'::jsonb then
  raise exception 'COMPLEMENTOS_INVALIDOS' using errcode='22023';
 end if;
 foreach k in array array['cargo','instituicao','interesses','frase','instagram','linkedin','github','portfolio'] loop
  if coalesce(jsonb_typeof(p_dados->k),'null') not in ('string','null') then raise exception 'COMPLEMENTOS_INVALIDOS' using errcode='22023';end if;
  v:=nullif(btrim(p_dados->>k),'');
  limite:=case k when 'cargo' then 80 when 'instituicao' then 100 when 'interesses' then 180 when 'frase' then 140 when 'portfolio' then 200 else 100 end;
  if v is not null and (char_length(v)>limite or v ~ '[[:cntrl:]]') then raise exception 'COMPLEMENTOS_INVALIDOS' using errcode='22023';end if;
  if k in ('cargo','instituicao','interesses','frase') then perform celevari_access_private.moderacao_texto(v,false);
  elsif v is not null then
   if (k='instagram' and v !~ '^[A-Za-z0-9_.]{1,30}$') or (k='linkedin' and v !~ '^[A-Za-z0-9_-]{3,100}$')
    or (k='github' and v !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$')
    or (k='portfolio' and v !~ '^https://([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?[.])+[A-Za-z]{2,24}(/[A-Za-z0-9._~/-]*)?$') then
    raise exception 'COMPLEMENTOS_LINK_INVALIDO' using errcode='22023';
   end if;
   perform celevari_access_private.moderacao_texto(v,k<>'portfolio');
  end if;
  d:=d||jsonb_build_object(k,v);
 end loop;
 moldura:=coalesce(p_dados->>'moldura','minimalista');
 if moldura not in ('minimalista','dourada','esmeralda','safira') then raise exception 'COMPLEMENTOS_INVALIDOS' using errcode='22023';end if;
 if jsonb_typeof(p_dados->'mostrar_detalhes') is distinct from 'boolean' or jsonb_typeof(p_dados->'mostrar_links') is distinct from 'boolean' then raise exception 'COMPLEMENTOS_INVALIDOS' using errcode='22023';end if;
 d:=d||jsonb_build_object('moldura',moldura,'mostrar_detalhes',p_dados->'mostrar_detalhes','mostrar_links',p_dados->'mostrar_links');
 if p_equipe then
  insert into celevari_access_private.perfil_complementos(equipe_id,dados) values(p_id,d) on conflict(equipe_id) do update set dados=excluded.dados,atualizado_em=now();
 else
  insert into celevari_access_private.perfil_complementos(formando_id,dados) values(p_id,d) on conflict(formando_id) do update set dados=excluded.dados,atualizado_em=now();
 end if;
 return d;
end
$$;

create function public.perfil_complementos_ler(p_id uuid,p_equipe boolean,p_proprio boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$ select celevari_access_private.perfil_complementos_ler(p_id,p_equipe,p_proprio) $$;

-- Executa salvamento antigo (inclui moderação/MFA) e novo no mesmo statement/transação.
create function public.salvar_perfil_social_v2(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text,p_complementos jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; d jsonb;
begin
 r:=public.salvar_perfil_social(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa,p_username);
 d:=celevari_access_private.perfil_complementos_salvar((r->'perfil'->>'formando_id')::uuid,false,p_complementos);
 return r||jsonb_build_object('complementos',d);
end
$$;
create function public.admin_perfil_salvar_v2(p_nome text,p_nascimento date,p_bio text,p_avatar_path text,p_capa_path text,p_cor text,p_posicao_capa smallint,p_username text,p_publicado boolean,p_complementos jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; d jsonb;
begin
 r:=public.admin_perfil_salvar(p_nome,p_nascimento,p_bio,p_avatar_path,p_capa_path,p_cor,p_posicao_capa,p_username,p_publicado);
 d:=celevari_access_private.perfil_complementos_salvar((r->'perfil'->>'formando_id')::uuid,true,p_complementos);
 return r||jsonb_build_object('complementos',d);
end
$$;
revoke all on function celevari_access_private.perfil_complementos_ler(uuid,boolean,boolean),celevari_access_private.perfil_complementos_salvar(uuid,boolean,jsonb),public.perfil_complementos_ler(uuid,boolean,boolean),public.salvar_perfil_social_v2(text,date,text,text,text,text,smallint,text,jsonb),public.admin_perfil_salvar_v2(text,date,text,text,text,text,smallint,text,boolean,jsonb) from public,anon,authenticated;
grant execute on function celevari_access_private.perfil_complementos_ler(uuid,boolean,boolean),celevari_access_private.perfil_complementos_salvar(uuid,boolean,jsonb),public.perfil_complementos_ler(uuid,boolean,boolean),public.salvar_perfil_social_v2(text,date,text,text,text,text,smallint,text,jsonb),public.admin_perfil_salvar_v2(text,date,text,text,text,text,smallint,text,boolean,jsonb) to authenticated;
