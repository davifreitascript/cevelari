-- Cadastro autônomo: mantém registros de solicitação, aceite e decisão histórica.
-- O RPC existente continua compatível com clientes antigos.
create or replace function celevari_private.solicitar_cadastro_formando(
  p_nome text, p_curso text, p_termos text, p_privacidade text, p_aceite boolean
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  s public.solicitacoes_cadastro_formando%rowtype;
  v_formando uuid;
begin
  if v_uid is null
     or exists(select 1 from public.administradores a where a.user_id=v_uid)
     or celevari_access_private.moderador_ativo(v_uid) then
    raise exception 'ACESSO_NEGADO' using errcode='42501';
  end if;
  perform public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);
  if p_nome is null or char_length(btrim(p_nome)) not between 2 and 120
     or p_curso is null or char_length(btrim(p_curso)) not between 2 and 120
     or p_nome ~ '[[:cntrl:]]' or p_curso ~ '[[:cntrl:]]' then
    raise exception 'DADOS_INVALIDOS' using errcode='22023';
  end if;
  select lower(btrim(u.email)) into v_email from auth.users u
    where u.id=v_uid and u.email_confirmed_at is not null;
  if v_email is null then raise exception 'EMAIL_NAO_CONFIRMADO' using errcode='42501'; end if;
  if not coalesce(celevari_access_private.conta_verificada(),false) then
    raise exception 'ACESSO_NEGADO' using errcode='42501';
  end if;

  -- Serializa reenvios da mesma conta. A linha também é bloqueada pela decisão administrativa legada.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 831702));
  select * into s from public.solicitacoes_cadastro_formando
    where auth_user_id=v_uid for update;
  if found then
    if s.email is distinct from v_email then raise exception 'CADASTRO_EXISTENTE' using errcode='22023'; end if;
    if s.status='recusado' then return 'recusado'; end if;
    if s.status='aprovado' then
      if exists(select 1 from public.formandos f where f.id=s.formando_id and f.auth_user_id=v_uid and f.arquivado_em is null) then
        return 'aprovado';
      end if;
      raise exception 'CADASTRO_EXISTENTE' using errcode='22023';
    end if;
  end if;
  if exists(select 1 from public.formandos f where f.auth_user_id=v_uid or lower(f.email)=v_email) then
    raise exception 'CADASTRO_EXISTENTE' using errcode='22023';
  end if;
  -- Moderação preventiva antes de criar o perfil.
  perform celevari_access_private.moderacao_texto(btrim(p_nome),false);
  perform celevari_access_private.moderacao_texto(btrim(p_curso),false);

  insert into public.solicitacoes_cadastro_formando as r
    (email,auth_user_id,nome,curso,status,solicitado_em,termos_versao,privacidade_versao,aceite_em)
  values (v_email,v_uid,btrim(p_nome),btrim(p_curso),'pendente',now(),p_termos,p_privacidade,now())
  on conflict (email) do update set
    auth_user_id=excluded.auth_user_id,nome=excluded.nome,curso=excluded.curso,
    status='pendente',solicitado_em=now(),termos_versao=excluded.termos_versao,
    privacidade_versao=excluded.privacidade_versao,aceite_em=now()
  where r.status in ('aguardando_confirmacao','pendente') and (r.auth_user_id is null or r.auth_user_id=v_uid)
  returning * into s;
  if not found then raise exception 'CADASTRO_EXISTENTE' using errcode='22023'; end if;

  -- A criação do perfil e o aceite ocorrem numa única transação.
  -- A publicação na turma segue a política de visibilidade existente.
  insert into public.formandos(nome,curso,email,auth_user_id,publicado)
    values(s.nome,s.curso,s.email,v_uid,false) returning id into v_formando;
  insert into public.aceites_legais_formandos(formando_id,termos_versao,privacidade_versao,aceite_em,maior_de_idade_declarado)
    values(v_formando,s.termos_versao,s.privacidade_versao,s.aceite_em,true);
  update public.solicitacoes_cadastro_formando
    set status='aprovado',decidido_em=now(),decidido_por=null,formando_id=v_formando where id=s.id;
  return 'aprovado';
exception when unique_violation then
  raise exception 'CADASTRO_EXISTENTE' using errcode='22023';
end;
$$;

-- Consulta limitada ao titular com os mesmos controles do editor de perfil.
-- Retorna exclusivamente um estado; não revela perfil, conta ou identificadores.
create or replace function celevari_access_private.perfil_username_disponibilidade(p_username text,p_equipe boolean)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare v_id uuid; v_username text:=lower(btrim(p_username)); v_uid uuid:=auth.uid();
begin
  if v_uid is null or p_equipe is null then
    raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';
  end if;
  v_id:=case when p_equipe then public.meu_perfil_admin_id() else public.meu_formando_id() end;
  if v_id is null or not coalesce(celevari_access_private.perfil_complementos_titular(v_id,p_equipe),false) then
    raise exception 'PERFIL_ACESSO_NEGADO' using errcode='42501';
  end if;
  if v_username is null or v_username !~ '^[a-z0-9_]{3,24}$'
     or v_username in ('admin','administrator','celevari','suporte','support','moderador','oficial','sistema') then
    return 'invalido';
  end if;
  begin
    perform celevari_access_private.moderacao_texto(v_username,true);
  exception when sqlstate '22023' then
    if sqlerrm='MODERACAO_TEXTO_REJEITADO' then return 'invalido'; end if;
    raise;
  end;
  if exists(select 1 from public.perfis_formandos p join public.formandos f on f.id=p.formando_id
      where p.username=v_username and (case when p_equipe then f.auth_user_id is distinct from v_uid else p.formando_id<>v_id end))
     or exists(select 1 from celevari_access_private.perfis_admin a
      where a.username=v_username and (case when p_equipe then a.id<>v_id else a.user_id is distinct from v_uid end)) then
    return 'indisponivel';
  end if;
  return 'disponivel';
end;
$$;

create or replace function public.perfil_username_disponibilidade(p_username text,p_equipe boolean)
returns text language sql stable security invoker set search_path = ''
as $$ select celevari_access_private.perfil_username_disponibilidade(p_username,p_equipe) $$;
revoke all on function celevari_access_private.perfil_username_disponibilidade(text,boolean) from public,anon,authenticated;
revoke all on function public.perfil_username_disponibilidade(text,boolean) from public,anon,authenticated;
grant execute on function celevari_access_private.perfil_username_disponibilidade(text,boolean) to authenticated;
grant execute on function public.perfil_username_disponibilidade(text,boolean) to authenticated;
notify pgrst,'reload schema';
