-- Preservar identidade do moderador sem alterar o cadastro e os registros financeiros de origem.
alter table celevari_access_private.perfis_admin
  add column origem_formando_id uuid,
  add column avatar_herdado text,
  add column capa_herdada text,
  add constraint perfis_admin_avatar_herdado_check check (
    avatar_herdado is null or (origem_formando_id is not null and
      avatar_herdado ~ ('^'||origem_formando_id::text||'/[0-9a-f-]{36}[.](jpg|png|webp)$'))
  ),
  add constraint perfis_admin_capa_herdada_check check (
    capa_herdada is null or (origem_formando_id is not null and
      capa_herdada ~ ('^'||origem_formando_id::text||'/[0-9a-f-]{36}[.](jpg|png|webp)$'))
  );

-- O @usuario continua exclusivo por conta, incluindo o perfil histórico.
create or replace function celevari_access_private.username_social_unico()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_usuario uuid;
begin
 if new.username is null then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.username,839517));
 if tg_table_schema='public' then
  select f.auth_user_id into v_usuario from public.formandos f where f.id=new.formando_id;
  if exists(select 1 from celevari_access_private.perfis_admin a where a.username=new.username and
    (v_usuario is null or a.user_id is distinct from v_usuario)) then
   raise exception 'USERNAME_INDISPONIVEL' using errcode='23505';
  end if;
 else
  if exists(select 1 from public.perfis_formandos p join public.formandos f on f.id=p.formando_id
    where p.username=new.username and f.auth_user_id is distinct from new.user_id) then
   raise exception 'USERNAME_INDISPONIVEL' using errcode='23505';
  end if;
 end if;
 return new;
end $$;

-- Função interna, sem EXECUTE para clientes; chamada por fluxos já autorizados.
create or replace function celevari_access_private.herdar_perfil_moderador(p_usuario uuid)
returns void language plpgsql set search_path='' as $$
declare f public.formandos%rowtype; p public.perfis_formandos%rowtype;
 v_priv public.perfis_formandos_privados%rowtype;
 a celevari_access_private.perfis_admin%rowtype;
 v_nome text; v_avatar text; v_capa text; v_qtd integer;
begin
 if p_usuario is null or not celevari_access_private.moderador_ativo(p_usuario) then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_usuario::text,90211));
 select count(*) into v_qtd from public.formandos where auth_user_id=p_usuario and arquivado_em is null;
 if v_qtd=0 then return; end if;
 if v_qtd<>1 then raise exception 'PERFIL_ORIGEM_AMBIGUO'; end if;
 select * into a from celevari_access_private.perfis_admin where user_id=p_usuario for update;
 if found and (a.origem_formando_id is not null or a.nome<>'Moderador' or a.username is not null
   or a.bio is not null or a.avatar_path is not null or a.capa_path is not null
   or a.nascimento is not null or a.nome_alterado_em is not null or a.publicado) then return; end if;
 select * into f from public.formandos where auth_user_id=p_usuario and arquivado_em is null for update;
 select * into p from public.perfis_formandos where formando_id=f.id for update;
 select * into v_priv from public.perfis_formandos_privados where formando_id=f.id;
 v_nome:=left(btrim(coalesce(p.nome_exibicao,f.nome)),50);
 if char_length(v_nome)<2 then v_nome:='Moderador'; end if;
 -- Herda somente arquivos existentes que já passaram pela moderação.
 select m.caminho into v_avatar from celevari_access_private.moderacao_midias m
 where m.usuario_id=p_usuario and m.perfil_id=f.id and m.bucket='perfis-formandos'
   and m.caminho=p.avatar_path and m.destino='avatar' and m.estado='aprovada'
   and exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.caminho) limit 1;
 select m.caminho into v_capa from celevari_access_private.moderacao_midias m
 where m.usuario_id=p_usuario and m.perfil_id=f.id and m.bucket='perfis-formandos'
   and m.caminho=p.capa_path and m.destino='capa' and m.estado='aprovada'
   and exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.caminho) limit 1;
 insert into celevari_access_private.perfis_admin(user_id,nome,username,bio,posicao_capa,nascimento,
  nome_alterado_em,publicado,origem_formando_id,avatar_herdado,capa_herdada)
 values(p_usuario,v_nome,p.username,coalesce(p.bio,left(f.mensagem,300)),coalesce(p.posicao_capa,50),
  v_priv.nascimento,v_priv.nome_alterado_em,f.publicado and p.username is not null
    and v_nome not in ('Moderador','Administrador'),f.id,v_avatar,v_capa)
 on conflict(user_id) do update set nome=excluded.nome,username=excluded.username,bio=excluded.bio,
  posicao_capa=excluded.posicao_capa,nascimento=excluded.nascimento,nome_alterado_em=excluded.nome_alterado_em,
  publicado=excluded.publicado,origem_formando_id=excluded.origem_formando_id,
  avatar_herdado=excluded.avatar_herdado,capa_herdada=excluded.capa_herdada
 where perfis_admin.origem_formando_id is null and perfis_admin.nome='Moderador'
  and perfis_admin.username is null and perfis_admin.bio is null
  and perfis_admin.avatar_path is null and perfis_admin.capa_path is null
  and perfis_admin.nascimento is null and perfis_admin.nome_alterado_em is null and not perfis_admin.publicado
 returning * into a;
 if not found then return; end if;
 insert into celevari_access_private.perfil_complementos(equipe_id,dados)
 select a.id,c.dados from celevari_access_private.perfil_complementos c where c.formando_id=f.id
 on conflict(equipe_id) do nothing;
end $$;
revoke all on function celevari_access_private.herdar_perfil_moderador(uuid) from public,anon,authenticated;

-- A mídia herdada continua no bucket original e exige a mesma autorização de leitura da equipe.
create or replace function celevari_access_private.midia_moderador_herdada_leitura(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and celevari_access_private.acesso_site() and exists (
  select 1 from celevari_access_private.perfis_admin a
  join public.formandos f on f.id=a.origem_formando_id and f.auth_user_id=a.user_id
  join celevari_access_private.moderacao_midias m on m.perfil_id=f.id and m.usuario_id=a.user_id
   and m.bucket='perfis-formandos' and m.caminho=p_path and m.estado='aprovada'
  where celevari_access_private.moderador_ativo(a.user_id)
   and ((a.avatar_path is null and a.avatar_herdado=p_path and m.destino='avatar')
     or (a.capa_path is null and a.capa_herdada=p_path and m.destino='capa'))
   and (a.publicado or (a.user_id=auth.uid() and celevari_access_private.equipe_mfa())
     or (public.is_admin_mfa() and m.destino='avatar'))
 )
$$;
revoke all on function celevari_access_private.midia_moderador_herdada_leitura(text) from public,anon;
grant execute on function celevari_access_private.midia_moderador_herdada_leitura(text) to authenticated;
alter policy perfil_imagem_leitura on storage.objects using
 (bucket_id='perfis-formandos' and
   (exists(select 1 from public.perfis_formandos p where objects.name=p.avatar_path or objects.name=p.capa_path)
    or celevari_access_private.moderacao_midia_propria_aprovada(name)
    or celevari_access_private.midia_moderador_herdada_leitura(name)));
alter policy perfil_imagem_limitar_leitura on storage.objects using
 (bucket_id<>'perfis-formandos' or
   exists(select 1 from public.perfis_formandos p where objects.name=p.avatar_path or objects.name=p.capa_path)
   or celevari_access_private.moderacao_midia_propria_aprovada(name)
   or celevari_access_private.midia_moderador_herdada_leitura(name));
CREATE OR REPLACE FUNCTION public.meu_formando_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT f.id
    FROM public.formandos AS f
    WHERE f.auth_user_id = (SELECT auth.uid()) AND f.arquivado_em IS NULL AND NOT celevari_access_private.moderador_ativo(f.auth_user_id) AND EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND (s.not_after IS NULL OR s.not_after > now()))
    LIMIT 1;
$function$;
CREATE OR REPLACE FUNCTION public.pix_direto_meu_formando()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND s.aal::text = 'aal2' AND (s.not_after IS NULL OR s.not_after > now())) THEN
    RAISE EXCEPTION 'PIX_MFA_OBRIGATORIO' USING ERRCODE='42501';
  END IF;
  SELECT f.id INTO STRICT v_id FROM public.formandos f WHERE f.auth_user_id=auth.uid() AND f.arquivado_em IS NULL AND NOT celevari_access_private.moderador_ativo(f.auth_user_id);
  RETURN v_id;
EXCEPTION WHEN no_data_found OR too_many_rows THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
END;
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.acesso_site()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT celevari_access_private.conta_verificada() AND (
   public.is_admin() OR public.meu_formando_id() IS NOT NULL OR (celevari_access_private.moderador_ativo(auth.uid()) AND EXISTS (SELECT 1 FROM public.formandos f WHERE f.auth_user_id=auth.uid() AND f.arquivado_em IS NULL)) OR EXISTS (
      SELECT 1 FROM public.aceites_legais_visitantes a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.termos_versao = '1.5' AND a.privacidade_versao = '1.5'
   )
 );
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.moderadores_alterar(p_email text, p_ativo boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_qtd bigint;
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
 if p_ativo is null then raise exception 'PEDIDO_INVALIDO';end if;
 select count(*) into v_qtd from auth.users u where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false);
 if v_qtd<>1 then raise exception 'CONTA_INDISPONIVEL';end if;
 select u.id into v_id from auth.users u where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false);
 if v_id=auth.uid() or exists(select 1 from public.administradores a where a.user_id=v_id) then raise exception 'CONTA_ADMIN';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_id::text,90211));
 if p_ativo then
  if not exists(select 1 from public.formandos f where f.auth_user_id=v_id and f.arquivado_em is null) and not exists(select 1 from public.aceites_legais_visitantes a where a.user_id=v_id and a.termos_versao='1.5' and a.privacidade_versao='1.5') then raise exception 'ACEITE_SITE_PENDENTE';end if;
  insert into celevari_access_private.moderadores(user_id,ativo,alterado_por) values(v_id,true,auth.uid()) on conflict(user_id) do update set ativo=true,alterado_em=now(),alterado_por=auth.uid() where not moderadores.ativo;
 else
  update celevari_access_private.moderadores set ativo=false,alterado_em=now(),alterado_por=auth.uid() where user_id=v_id and ativo;
 end if;
 if not found then return false;end if;
 insert into celevari_access_private.moderadores_auditoria(ator,alvo,acao) values(auth.uid(),v_id,case when p_ativo then 'nomeado' else 'removido' end);
 if p_ativo then perform celevari_access_private.herdar_perfil_moderador(v_id);
 else update celevari_access_private.perfis_admin set publicado=false where user_id=v_id; end if;
 return true;
end $function$;
CREATE OR REPLACE FUNCTION celevari_access_private.admin_perfil_meu()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p celevari_access_private.perfis_admin%rowtype;
begin
 if auth.uid() is null or not coalesce(celevari_access_private.equipe_mfa(),false) or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 if celevari_access_private.moderador_ativo(auth.uid()) then perform celevari_access_private.herdar_perfil_moderador(auth.uid()); end if;
 insert into celevari_access_private.perfis_admin(user_id,nome) values(auth.uid(),case when celevari_access_private.moderador_ativo(auth.uid()) then 'Moderador' else 'Administrador' end) on conflict(user_id) do nothing;
 select * into p from celevari_access_private.perfis_admin where user_id=auth.uid();
 return celevari_access_private.admin_perfil_payload(p,true);
end;
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.admin_perfil_payload(p celevari_access_private.perfis_admin, p_proprio boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('formando',jsonb_build_object('id',p.id,'nome',p.nome,'curso',case when celevari_access_private.moderador_ativo(p.user_id) then 'Moderador' else 'Administrador' end,'mensagem',null,'foto_url',null,'username',p.username,'entrada',to_char(u.created_at at time zone 'America/Bahia','YYYY-MM')),
  'perfil',jsonb_build_object('formando_id',p.id,'nome_exibicao',p.nome,'username',p.username,'bio',p.bio,'avatar_path',coalesce(p.avatar_path,'formando:'||p.avatar_herdado),'capa_path',coalesce(p.capa_path,'formando:'||p.capa_herdada),'cor','#9b794b','posicao_capa',p.posicao_capa),
  'publicado',p.publicado,'privado',case when p_proprio then jsonb_build_object('nascimento',p.nascimento,'nome_alterado_em',p.nome_alterado_em) else null end)
 from auth.users u where u.id=p.user_id
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.admin_perfis_publicos()
 RETURNS TABLE(id uuid, nome text, username text, bio text, avatar_path text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not coalesce(celevari_access_private.acesso_site(),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501'; end if;
 return query select a.id,a.nome,a.username,a.bio,coalesce(a.avatar_path,'formando:'||a.avatar_herdado) from celevari_access_private.perfis_admin a where celevari_access_private.equipe_ativa(a.user_id) and a.publicado order by a.nome,a.id;
end;
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.moderadores_perfis_listar()
 RETURNS TABLE(email text, ativo boolean, alterado_em timestamp with time zone, perfil_id uuid, nome text, username text, avatar_path text, publicado boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not coalesce(public.is_admin_mfa(),false) then
  raise exception 'ACESSO_NEGADO' using errcode='42501';
 end if;
 return query
 select u.email::text,m.ativo,m.alterado_em,p.id,p.nome,p.username,coalesce(p.avatar_path,'formando:'||p.avatar_herdado),coalesce(p.publicado,false)
 from celevari_access_private.moderadores m
 join auth.users u on u.id=m.user_id
 left join celevari_access_private.perfis_admin p on p.user_id=m.user_id and m.ativo
  and celevari_access_private.moderador_ativo(m.user_id)
 order by m.ativo desc,m.alterado_em desc,u.email limit 100;
end
$function$;
CREATE OR REPLACE FUNCTION celevari_access_private.perfil_salvar_v3(p_nome text, p_nascimento date, p_bio text, p_cor text, p_username text, p_complementos jsonb, p_equipe boolean, p_publicado boolean, p_remover_capa boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_avatar text; v_capa text; v_pos smallint:=50;
begin
 if auth.uid() is null or p_equipe is null or p_remover_capa is null then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 v_id:=case when p_equipe then public.meu_perfil_admin_id() else public.meu_formando_id() end;
 if v_id is null or not coalesce(celevari_access_private.perfil_complementos_titular(v_id,p_equipe),false) then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 if p_equipe then
  select p.avatar_path,p.capa_path,p.posicao_capa into v_avatar,v_capa,v_pos
   from celevari_access_private.perfis_admin p where p.id=v_id and p.user_id=auth.uid() for update;
  if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
 else
  perform 1 from public.formandos f where f.id=v_id and f.auth_user_id=auth.uid() and f.arquivado_em is null for update;
  if not found then raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';end if;
  select p.avatar_path,p.capa_path,p.posicao_capa into v_avatar,v_capa,v_pos from public.perfis_formandos p where p.formando_id=v_id for update;
 end if;
 if p_remover_capa then
  v_capa:=null;v_pos:=50;
  if p_equipe then update celevari_access_private.perfis_admin set capa_herdada=null where id=v_id and user_id=auth.uid(); end if;
 end if;
 if p_equipe then
  return public.admin_perfil_salvar_v2(p_nome,p_nascimento,p_bio,v_avatar,v_capa,p_cor,coalesce(v_pos,50)::smallint,p_username,p_publicado,p_complementos);
 end if;
 return public.salvar_perfil_social_v2(p_nome,p_nascimento,p_bio,v_avatar,v_capa,p_cor,coalesce(v_pos,50)::smallint,p_username,p_complementos);
end;
$function$;
create or replace view celevari_access_private.perfis_sociais_publicados as
 SELECT f.id,
    f.auth_user_id AS user_id,
    'formando'::text AS tipo,
    COALESCE(p.nome_exibicao, f.nome) AS nome,
    f.curso,
    f.foto_url,
    p.avatar_path,
    p.username
   FROM public.formandos f
     LEFT JOIN public.perfis_formandos p ON p.formando_id = f.id
  WHERE f.publicado AND f.arquivado_em IS NULL AND NOT celevari_access_private.equipe_ativa(f.auth_user_id)
UNION ALL
 SELECT a.id,
    a.user_id,
    'administrador'::text AS tipo,
    a.nome,
        CASE
            WHEN celevari_access_private.moderador_ativo(a.user_id) THEN 'Moderador'::text
            ELSE 'Administrador'::text
        END AS curso,
    NULL::text AS foto_url,
    coalesce(a.avatar_path,'formando:'||a.avatar_herdado) AS avatar_path,
    a.username
   FROM celevari_access_private.perfis_admin a
  WHERE a.publicado AND celevari_access_private.equipe_ativa(a.user_id);
-- Recuperar perfis genéricos que já foram promovidos.
do $$
declare m record;
begin
 for m in select user_id from celevari_access_private.moderadores where ativo loop
  perform celevari_access_private.herdar_perfil_moderador(m.user_id);
 end loop;
end $$;
