-- Inscrições públicas ficam separadas dos formandos até aprovação administrativa.
create table public.solicitacoes_cadastro_formando (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and char_length(email) between 5 and 254),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  nome text check (char_length(nome) between 2 and 120),
  curso text check (char_length(curso) between 2 and 120),
  status text not null default 'aguardando_confirmacao' check (status in ('aguardando_confirmacao','pendente','aprovado','recusado')),
  criado_em timestamptz not null default now(),
  solicitado_em timestamptz,
  termos_versao text,
  privacidade_versao text,
  aceite_em timestamptz,
  decidido_em timestamptz,
  decidido_por uuid references auth.users(id) on delete set null,
  formando_id uuid references public.formandos(id) on delete set null,
  constraint solicitacao_dados_confirmados check (
    status = 'aguardando_confirmacao' or
    (auth_user_id is not null and nome is not null and curso is not null
     and solicitado_em is not null and aceite_em is not null
     and termos_versao is not null and privacidade_versao is not null)
  )
);
create index solicitacoes_cadastro_status_data_idx on public.solicitacoes_cadastro_formando(status, solicitado_em desc);
alter table public.solicitacoes_cadastro_formando enable row level security;
revoke all on public.solicitacoes_cadastro_formando from public, anon, authenticated;
grant select on public.solicitacoes_cadastro_formando to authenticated;
grant select, insert, update, delete on public.solicitacoes_cadastro_formando to service_role;
create policy "Solicitante consulta proprio cadastro" on public.solicitacoes_cadastro_formando
  for select to authenticated using (auth_user_id = (select auth.uid()));
create policy "Admin MFA consulta solicitacoes" on public.solicitacoes_cadastro_formando
  for select to authenticated using ((select public.is_admin_mfa()));

create schema if not exists celevari_private;
revoke all on schema celevari_private from public, anon, authenticated;
grant usage on schema celevari_private to authenticated;

-- Apenas o titular do e-mail confirmado pode concluir a solicitação.
create function celevari_private.solicitar_cadastro_formando(
  p_nome text, p_curso text, p_termos text, p_privacidade text, p_aceite boolean
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_status text;
begin
  if v_uid is null or public.is_admin() is distinct from false then
    raise exception 'ACESSO_NEGADO' using errcode = '42501';
  end if;
  perform public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);
  if p_nome is null or char_length(btrim(p_nome)) not between 2 and 120
      or p_curso is null or char_length(btrim(p_curso)) not between 2 and 120 then
    raise exception 'DADOS_INVALIDOS' using errcode = '22023';
  end if;
  select lower(btrim(u.email)) into v_email from auth.users u
    where u.id = v_uid and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'EMAIL_NAO_CONFIRMADO' using errcode = '42501';
  end if;
  if exists(select 1 from public.formandos f where f.auth_user_id=v_uid or lower(f.email)=v_email) then
    raise exception 'CADASTRO_EXISTENTE' using errcode = '22023';
  end if;
  select s.status into v_status from public.solicitacoes_cadastro_formando s
    where s.auth_user_id=v_uid and s.status <> 'aguardando_confirmacao';
  if found then return v_status; end if;

  insert into public.solicitacoes_cadastro_formando as s
    (email,auth_user_id,nome,curso,status,solicitado_em,termos_versao,privacidade_versao,aceite_em)
  values
    (v_email,v_uid,btrim(p_nome),btrim(p_curso),'pendente',now(),p_termos,p_privacidade,now())
  on conflict (email) do update set
    auth_user_id=excluded.auth_user_id, nome=excluded.nome, curso=excluded.curso,
    status='pendente', solicitado_em=now(), termos_versao=excluded.termos_versao,
    privacidade_versao=excluded.privacidade_versao, aceite_em=now()
  where s.status='aguardando_confirmacao' and (s.auth_user_id is null or s.auth_user_id=v_uid)
  returning status into v_status;
  if not found then
    select s.status into v_status from public.solicitacoes_cadastro_formando s where s.email=v_email and s.auth_user_id=v_uid;
    if not found then raise exception 'CADASTRO_EXISTENTE' using errcode='22023'; end if;
  end if;
  return v_status;
end;
$$;

-- Aprovação e criação do perfil ocorrem na mesma transação.
create function celevari_private.decidir_solicitacao_cadastro_formando(p_id uuid,p_aprovar boolean)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  s public.solicitacoes_cadastro_formando%rowtype;
  v_formando uuid;
  v_email text;
  v_uid uuid := auth.uid();
begin
  if v_uid is null or public.is_admin_mfa() is distinct from true then
    raise exception 'ACESSO_NEGADO' using errcode='42501';
  end if;
  if p_aprovar is null then raise exception 'DADOS_INVALIDOS' using errcode='22023'; end if;
  select * into s from public.solicitacoes_cadastro_formando where id=p_id for update;
  if not found then raise exception 'SOLICITACAO_INDISPONIVEL' using errcode='22023'; end if;
  if s.status <> 'pendente' then raise exception 'SOLICITACAO_INDISPONIVEL' using errcode='22023'; end if;
  if not p_aprovar then
    update public.solicitacoes_cadastro_formando set status='recusado',decidido_em=now(),decidido_por=v_uid where id=s.id;
    return 'recusado';
  end if;
  select lower(btrim(u.email)) into v_email from auth.users u where u.id=s.auth_user_id and u.email_confirmed_at is not null;
  if v_email is distinct from s.email then raise exception 'EMAIL_NAO_CONFIRMADO' using errcode='22023'; end if;
  if exists (select 1 from public.administradores a where a.user_id=s.auth_user_id)
    or exists (select 1 from public.formandos f where f.auth_user_id=s.auth_user_id or lower(f.email)=s.email) then
    raise exception 'CADASTRO_EXISTENTE' using errcode='22023';
  end if;
  insert into public.formandos(nome,curso,email,auth_user_id,publicado)
    values(s.nome,s.curso,s.email,s.auth_user_id,false) returning id into v_formando;
  insert into public.aceites_legais_formandos(formando_id,termos_versao,privacidade_versao,aceite_em,maior_de_idade_declarado)
    values(v_formando,s.termos_versao,s.privacidade_versao,s.aceite_em,true);
  update public.solicitacoes_cadastro_formando
    set status='aprovado',decidido_em=now(),decidido_por=v_uid,formando_id=v_formando where id=s.id;
  return 'aprovado';
end;
$$;

-- Os wrappers não elevam privilégios; as funções internas verificam a identidade e o MFA.
create function public.solicitar_cadastro_formando(p_nome text,p_curso text,p_termos text,p_privacidade text,p_aceite boolean)
returns text language sql security invoker set search_path = ''
as $$ select celevari_private.solicitar_cadastro_formando(p_nome,p_curso,p_termos,p_privacidade,p_aceite) $$;
create function public.decidir_solicitacao_cadastro_formando(p_id uuid,p_aprovar boolean)
returns text language sql security invoker set search_path = ''
as $$ select celevari_private.decidir_solicitacao_cadastro_formando(p_id,p_aprovar) $$;

revoke all on function celevari_private.solicitar_cadastro_formando(text,text,text,text,boolean) from public,anon,authenticated;
revoke all on function celevari_private.decidir_solicitacao_cadastro_formando(uuid,boolean) from public,anon,authenticated;
revoke all on function public.solicitar_cadastro_formando(text,text,text,text,boolean) from public,anon,authenticated;
revoke all on function public.decidir_solicitacao_cadastro_formando(uuid,boolean) from public,anon,authenticated;
grant execute on function celevari_private.solicitar_cadastro_formando(text,text,text,text,boolean) to authenticated;
grant execute on function celevari_private.decidir_solicitacao_cadastro_formando(uuid,boolean) to authenticated;
grant execute on function public.solicitar_cadastro_formando(text,text,text,text,boolean) to authenticated;
grant execute on function public.decidir_solicitacao_cadastro_formando(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
