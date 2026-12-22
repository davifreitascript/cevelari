begin;
-- Optional guest declaration is NOT proof of payment. Keep legacy proof workflow and locks.
create table celevari_private.pix2_declaracoes (
  contribuicao_id uuid primary key references public.contribuicoes_pix_direto(id) on delete restrict,
  criado_em timestamptz not null default now(),
  decisao text not null default 'pendente' check (decisao in ('pendente','aprovado','rejeitado')),
  decidido_em timestamptz,
  decidido_por uuid,
  verificacao text,
  check ((decisao='pendente' and decidido_em is null and decidido_por is null and verificacao is null)
    or (decisao<>'pendente' and decidido_em is not null and decidido_por is not null
        and verificacao is not null and char_length(btrim(verificacao)) between 10 and 500))
);
alter table celevari_private.pix2_declaracoes enable row level security;
revoke all on celevari_private.pix2_declaracoes from public,anon,authenticated,service_role;
create index pix2_declaracoes_decisao_idx on celevari_private.pix2_declaracoes(decisao,criado_em desc,contribuicao_id);
create function celevari_private.pix2_proteger_declaracao() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' then raise exception 'PIX2_DECLARACAO_IMUTAVEL' using errcode='22023'; end if;
  if old.decisao<>'pendente' or new.decisao='pendente' or new.contribuicao_id<>old.contribuicao_id or new.criado_em<>old.criado_em then
    raise exception 'PIX2_DECLARACAO_IMUTAVEL' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function celevari_private.pix2_proteger_declaracao() from public,anon,authenticated,service_role;
create trigger pix2_proteger_declaracao before update or delete on celevari_private.pix2_declaracoes
for each row execute function celevari_private.pix2_proteger_declaracao();

create function public.pix2_informar_pagamento(p_id uuid,p_token_hash text) returns text
language plpgsql security definer set search_path='' as $$
declare d public.contribuicoes_pix_direto%rowtype; v text;
begin
  if p_id is null or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'PIX_INDISPONIVEL' using errcode='22023'; end if;
  select * into d from public.contribuicoes_pix_direto where id=p_id and recuperacao_hash=p_token_hash for update;
  if not found or not celevari_private.pix2_integridade_valida(d)
     or not exists(select 1 from celevari_private.pix2_integridade where contribuicao_id=d.id and legado is false)
     or d.status<>'aguardando_pagamento' or exists(select 1 from public.pix_direto_revisoes where contribuicao_id=d.id)
     then raise exception 'PIX_INDISPONIVEL' using errcode='22023'; end if;
  -- One declaration per contribution, even under concurrent retries. No new contribution or money state.
  insert into celevari_private.pix2_declaracoes(contribuicao_id) values(d.id) on conflict do nothing;
  select decisao into v from celevari_private.pix2_declaracoes where contribuicao_id=d.id;
  return v;
end $$;
revoke all on function public.pix2_informar_pagamento(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.pix2_informar_pagamento(uuid,text) to service_role;

create function public.pix2_listar_declaracoes_admin(p_pagina integer,p_decisao text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
  if p_pagina is null or p_pagina not between 0 and 10000 or p_decisao is null or p_decisao not in ('pendente','aprovado','rejeitado','todos') then raise exception 'PIX_DADOS_INVALIDOS' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from (
    select x.contribuicao_id id,x.decisao,x.criado_em,x.decidido_em,x.verificacao motivo,
      d.formando_nome,d.nome_contribuinte,d.presente_titulo,d.valor_centavos,d.ambiente,d.status,d.referencia_bancaria,d.txid,
      exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id) cancelado,
      exists(select 1 from celevari_private.pix_comprovantes c where c.contribuicao_id=d.id and c.decisao in ('pendente','aprovado')) comprovante_ativo
    from celevari_private.pix2_declaracoes x join public.contribuicoes_pix_direto d on d.id=x.contribuicao_id
    where (p_decisao='todos' or x.decisao=p_decisao)
      and (p_decisao<>'pendente' or (d.status='aguardando_pagamento'
        and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id)
        and not exists(select 1 from celevari_private.pix_comprovantes c where c.contribuicao_id=d.id and c.decisao in ('pendente','aprovado'))))
    order by x.criado_em desc,x.contribuicao_id desc limit 25 offset p_pagina*25
  ) q),'[]'::jsonb);
end $$;
revoke all on function public.pix2_listar_declaracoes_admin(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.pix2_listar_declaracoes_admin(integer,text) to authenticated;

create function public.pix2_decidir_declaracao(p_id uuid,p_aprovar boolean,p_referencia text,p_verificacao text,p_conferiu boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare d public.contribuicoes_pix_direto%rowtype; x celevari_private.pix2_declaracoes%rowtype;
  v_ref text:=nullif(btrim(p_referencia),''); v_verificacao text:=nullif(btrim(p_verificacao),'');
begin
  if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
  if p_aprovar is null or v_verificacao is null or char_length(v_verificacao) not between 10 and 500
      or (p_aprovar and p_conferiu is distinct from true) then raise exception 'PIX_DADOS_INVALIDOS' using errcode='22023'; end if;
  -- Same lock ordering as receipt approval. Registration of a receipt serializes on d.
  perform 1 from public.formandos where id=(select formando_id from public.contribuicoes_pix_direto where id=p_id) for update;
  select * into d from public.contribuicoes_pix_direto where id=p_id for update;
  if not found then raise exception 'PIX_INDISPONIVEL' using errcode='22023'; end if;
  select * into x from celevari_private.pix2_declaracoes where contribuicao_id=p_id for update;
  if not found or x.decisao<>'pendente' or d.status<>'aguardando_pagamento'
      or not celevari_private.pix2_integridade_valida(d)
      or not exists(select 1 from celevari_private.pix2_integridade where contribuicao_id=d.id and legado is false)
      or exists(select 1 from public.pix_direto_revisoes where contribuicao_id=d.id)
      or exists(select 1 from celevari_private.pix_comprovantes c where c.contribuicao_id=d.id and c.decisao in ('pendente','aprovado'))
      then raise exception 'PIX_INDISPONIVEL' using errcode='22023'; end if;
  if p_aprovar then
    if v_ref is null or (d.ambiente='producao' and v_ref !~ '^E[A-Za-z0-9]{31}$') or (d.ambiente='teste' and v_ref !~ '^TESTE-[A-Za-z0-9]{8,40}$')
      then raise exception 'PIX_REFERENCIA_INVALIDA' using errcode='22023'; end if;
    update public.contribuicoes_pix_direto set status='recebido_informado',confirmado_em=now(),confirmado_por=auth.uid(),referencia_bancaria=v_ref where id=d.id;
  end if;
  update celevari_private.pix2_declaracoes set decisao=case when p_aprovar then 'aprovado' else 'rejeitado' end,
    decidido_em=now(),decidido_por=auth.uid(),verificacao=v_verificacao where contribuicao_id=d.id;
  return true;
end $$;
revoke all on function public.pix2_decidir_declaracao(uuid,boolean,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.pix2_decidir_declaracao(uuid,boolean,text,text,boolean) to authenticated;

-- Notifications retain original contract and avoid duplicate pending notifications for the same contribution.
create or replace function public.notificacoes_comprovantes_pix_admin() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from (
    select c.id,c.criado_em from celevari_private.pix_comprovantes c join public.contribuicoes_pix_direto d on d.id=c.contribuicao_id
    where c.decisao='pendente' and d.status='aguardando_pagamento' and d.ambiente='producao'
      and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id)
    union all
    select x.contribuicao_id id,x.criado_em from celevari_private.pix2_declaracoes x join public.contribuicoes_pix_direto d on d.id=x.contribuicao_id
    where x.decisao='pendente' and d.status='aguardando_pagamento' and d.ambiente='producao'
      and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id)
      and not exists(select 1 from celevari_private.pix_comprovantes c where c.contribuicao_id=d.id and c.decisao in ('pendente','aprovado'))
    order by criado_em desc,id desc limit 50
  ) q),'[]'::jsonb);
end $$;
revoke all on function public.notificacoes_comprovantes_pix_admin() from public,anon,authenticated,service_role;
grant execute on function public.notificacoes_comprovantes_pix_admin() to authenticated;

CREATE OR REPLACE FUNCTION public.pix_direto_consultar_interno(p_id uuid, p_token_hash text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'contribuicao_id',d.id,'ambiente',d.ambiente,'status',public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),
    'pix_expira_em',d.criado_em+interval '48 hours','valor_centavos',d.valor_centavos,
    'declaracao_elegivel',s.legado is false and d.status='aguardando_pagamento' and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id),
    'declaracao_status',x.decisao,
    'txid',d.txid,'formando_nome',d.formando_nome,'presente_titulo',d.presente_titulo,
    'titular',d.titular_snapshot,'cidade',d.cidade_snapshot,
    'chave',CASE WHEN public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento' AND cfg.modo=d.ambiente
      AND f.publicado AND p.ativo AND a.ativo AND a.chave_id=d.chave_id
      AND a.chave_atualizada_em=d.chave_atualizada_em
      AND public.pix_direto_chave_autorizada(d.formando_id)=d.chave_id
      THEN d.chave_snapshot ELSE NULL END)
  FROM public.contribuicoes_pix_direto d
  JOIN public.formandos f ON f.id=d.formando_id
  JOIN public.presentes p ON p.id=d.presente_id
  CROSS JOIN public.config_pix_direto cfg
  LEFT JOIN public.adesoes_pix_direto a ON a.formando_id=d.formando_id
  LEFT JOIN celevari_private.pix2_integridade s ON s.contribuicao_id=d.id
  LEFT JOIN celevari_private.pix2_declaracoes x ON x.contribuicao_id=d.id
  WHERE cfg.id AND d.id=p_id AND d.recuperacao_hash=p_token_hash
    AND celevari_private.pix2_integridade_valida(d)
$function$
;
revoke execute on function public.pix_direto_consultar_interno(uuid,text) from public,anon,authenticated;
grant execute on function public.pix_direto_consultar_interno(uuid,text) to service_role;

commit;
