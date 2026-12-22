begin;
-- Stage 5: test-only, explicit opt-in per connection. No production provider enabled.
create table celevari_private.pix2_motor_habilitacoes (
  conexao_id uuid primary key references celevari_private.pix2_conexoes_bancarias(id) on delete restrict,
  habilitada boolean not null default false,
  permitido_ate timestamptz not null,
  criado_em timestamptz not null default now()
);
alter table celevari_private.pix2_motor_habilitacoes enable row level security;
revoke all on celevari_private.pix2_motor_habilitacoes from public,anon,authenticated,service_role;

-- The service-role gateway can obtain a minimal connection context, but never bank
-- credentials or account details. This migration cannot process production.
create function public.pix2_motor_contexto(p_conexao uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
select jsonb_build_object('id',a.id,'ambiente',a.ambiente,'provedor',a.provedor,
  'modalidade',a.modalidade,'conta_ref_hash',a.conta_ref_hash)
from celevari_private.pix2_conexoes_bancarias a
join celevari_private.pix2_motor_habilitacoes h on h.conexao_id=a.id
where a.id=p_conexao and a.ambiente='teste' and a.estado='ativa'
  and a.validada_em<=now() and now()<a.autorizacao_ate
  and h.habilitada and now()<h.permitido_ate
  and auth.jwt()->>'role'='service_role'
$$;
revoke all on function public.pix2_motor_contexto(uuid) from public,anon,authenticated,service_role;
grant execute on function public.pix2_motor_contexto(uuid) to service_role;

-- Persist a new observation only when the candidate or result changes.
-- This is not a confirmation and does not update public contributions.
create function celevari_private.pix2_motor_observar(p_credito uuid) returns text
language plpgsql set search_path = '' as $$
declare v_id uuid; v_resultado text; anterior celevari_private.pix2_conciliacoes%rowtype;
begin
  select x.contribuicao_id,x.resultado into v_id,v_resultado
    from celevari_private.pix2_avaliar_credito(p_credito) x;
  if not found then raise exception 'PIX2_CREDITO_INDISPONIVEL' using errcode='22023'; end if;
  select * into anterior from celevari_private.pix2_conciliacoes
    where credito_id=p_credito order by avaliado_em desc,id desc limit 1;
  if not found or anterior.contribuicao_id is distinct from v_id or anterior.resultado is distinct from v_resultado then
    insert into celevari_private.pix2_conciliacoes(credito_id,contribuicao_id,resultado,avaliado_em)
      values(p_credito,v_id,v_resultado,clock_timestamp());
  end if;
  return v_resultado;
end $$;
revoke all on function celevari_private.pix2_motor_observar(uuid) from public,anon,authenticated,service_role;

-- Atomic ingest of one independently queried, settled incoming Pix + settled returns.
-- No credentials/raw bank response; service-side adapter must authenticate the bank.
create function celevari_private.pix2_motor_importar(
  p_conexao uuid, p_provedor text, p_conta_hash text, p_evento text,
  p_end_to_end_id text, p_txid text, p_valor_centavos bigint,
  p_recebido_em timestamptz, p_devolucoes jsonb
) returns jsonb language plpgsql set search_path = '' as $$
declare a celevari_private.pix2_conexoes_bancarias%rowtype;
  original celevari_private.pix2_conexoes_bancarias%rowtype;
  e celevari_private.pix2_eventos_bancarios%rowtype;
  c celevari_private.pix2_creditos_bancarios%rowtype;
  dev celevari_private.pix2_devolucoes_bancarias%rowtype;
  j jsonb; v_ref text; v_valor bigint; v_data timestamptz; normalizadas jsonb := '[]'::jsonb;
  digest text; v_repetido boolean; v_resultado text; item uuid;
begin
  -- Temporary serialization per environment for a small pilot; future finalization
  -- must coordinate on the same lock before recounting or settling.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('celevari:pix2:motor:teste',0));
  select * into a from celevari_private.pix2_conexoes_bancarias
    where id=p_conexao for share;
  if not found or a.ambiente<>'teste' or a.estado<>'ativa' or a.provedor is distinct from p_provedor
     or a.conta_ref_hash is distinct from p_conta_hash or a.validada_em is null
     or a.validada_em>now() or a.autorizacao_ate is null or a.autorizacao_ate<=now() then
    raise exception 'PIX2_CONEXAO_INDISPONIVEL' using errcode='22023';
  end if;
  perform 1 from celevari_private.pix2_motor_habilitacoes h
    where h.conexao_id=a.id and h.habilitada and h.permitido_ate>now() for share;
  if not found then raise exception 'PIX2_MOTOR_DESABILITADO' using errcode='22023'; end if;
  if p_evento is null or p_evento !~ '^[A-Za-z0-9._:-]{1,200}$'
     or p_end_to_end_id is null or p_end_to_end_id !~ '^TESTE-[A-Za-z0-9]{8,40}$'
     or (p_txid is not null and p_txid !~ '^[A-Za-z0-9]{1,25}$')
     or p_valor_centavos is null or p_valor_centavos not between 1 and 999999999999
     or p_recebido_em is null or not isfinite(p_recebido_em) or p_recebido_em>now()
     or p_devolucoes is null or jsonb_typeof(p_devolucoes)<>'array' then
    raise exception 'PIX2_DADOS_INVALIDOS' using errcode='22023';
  end if;
  if jsonb_array_length(p_devolucoes)>100 then
    raise exception 'PIX2_DADOS_INVALIDOS' using errcode='22023';
  end if;
  for j in select value from jsonb_array_elements(p_devolucoes) loop
    if jsonb_typeof(j)<>'object' or not (j ?& array['referencia','valor_centavos','ocorrido_em']) then
      raise exception 'PIX2_DADOS_INVALIDOS' using errcode='22023';
    end if;
    if (j-array['referencia','valor_centavos','ocorrido_em'])<>'{}'::jsonb
      or jsonb_typeof(j->'referencia')<>'string'
      or jsonb_typeof(j->'valor_centavos')<>'number'
      or jsonb_typeof(j->'ocorrido_em')<>'string'
      or (j->>'referencia') !~ '^[A-Za-z0-9._:-]{1,100}$'
      or (j->>'valor_centavos') !~ '^[1-9][0-9]{0,11}$'
      or (j->>'ocorrido_em') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$' then
      raise exception 'PIX2_DADOS_INVALIDOS' using errcode='22023';
    end if;
    v_ref:=j->>'referencia'; v_valor:=(j->>'valor_centavos')::bigint; v_data:=(j->>'ocorrido_em')::timestamptz;
    if v_valor>p_valor_centavos or not isfinite(v_data) or v_data<p_recebido_em or v_data>now() then
      raise exception 'PIX2_DADOS_INVALIDOS' using errcode='22023';
    end if;
    if exists(select 1 from jsonb_array_elements(normalizadas) x where x->>'referencia'=v_ref) then
      raise exception 'PIX2_DEVOLUCAO_DUPLICADA' using errcode='22023';
    end if;
    normalizadas:=normalizadas||jsonb_build_array(jsonb_build_object('referencia',v_ref,'valor_centavos',v_valor,
      'ocorrido_em',to_char(v_data at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
  end loop;
  select coalesce(jsonb_agg(x order by x->>'referencia'),'[]'::jsonb) into normalizadas from jsonb_array_elements(normalizadas) x;
  digest:=encode(extensions.digest(convert_to(jsonb_build_array(
    'pix2.motor.v1',a.id,p_provedor,p_conta_hash,p_end_to_end_id,p_txid,p_valor_centavos,
    (extract(epoch from p_recebido_em)*1000000)::bigint,normalizadas)::text,'UTF8'),'sha256'),'hex');
  select * into e from celevari_private.pix2_eventos_bancarios
    where conexao_id=a.id and evento_externo_id=p_evento;
  v_repetido:=found;
  if v_repetido then
    if e.tipo<>'consulta' or e.payload_sha256<>digest then
      raise exception 'PIX2_EVENTO_CONFLITANTE' using errcode='22023';
    end if;
  else
    insert into celevari_private.pix2_eventos_bancarios(conexao_id,ambiente,evento_externo_id,tipo,payload_sha256)
      values(a.id,a.ambiente,p_evento,'consulta',digest) returning * into e;
  end if;
  select * into c from celevari_private.pix2_creditos_bancarios
    where ambiente=a.ambiente and end_to_end_id=p_end_to_end_id;
  if found then
    select * into original from celevari_private.pix2_conexoes_bancarias where id=c.conexao_id;
    if c.conta_ref_hash<>p_conta_hash or c.txid is distinct from p_txid or c.valor_centavos<>p_valor_centavos
       or c.recebido_em<>p_recebido_em or original.formando_id<>a.formando_id
       or original.chave_id<>a.chave_id or original.chave_atualizada_em<>a.chave_atualizada_em then
      raise exception 'PIX2_CREDITO_CONFLITANTE' using errcode='22023';
    end if;
  else
    insert into celevari_private.pix2_creditos_bancarios(conexao_id,ambiente,conta_ref_hash,evento_consulta_id,
      end_to_end_id,txid,valor_centavos,recebido_em,consultado_em)
    values(a.id,a.ambiente,p_conta_hash,e.id,p_end_to_end_id,p_txid,p_valor_centavos,p_recebido_em,now())
    returning * into c;
  end if;
  for j in select value from jsonb_array_elements(normalizadas) loop
    v_ref:=j->>'referencia'; v_valor:=(j->>'valor_centavos')::bigint; v_data:=(j->>'ocorrido_em')::timestamptz;
    select * into dev from celevari_private.pix2_devolucoes_bancarias
      where ambiente=a.ambiente and referencia_devolucao=v_ref;
    if found then
      if dev.credito_id<>c.id or dev.valor_centavos<>v_valor or dev.ocorrido_em<>v_data then
        raise exception 'PIX2_DEVOLUCAO_CONFLITANTE' using errcode='22023';
      end if;
    else
      insert into celevari_private.pix2_devolucoes_bancarias(credito_id,ambiente,referencia_devolucao,valor_centavos,ocorrido_em)
        values(c.id,a.ambiente,v_ref,v_valor,v_data);
    end if;
  end loop;
  if (select coalesce(sum(valor_centavos),0) from celevari_private.pix2_devolucoes_bancarias where credito_id=c.id)>c.valor_centavos then
    raise exception 'PIX2_DEVOLUCAO_ACIMA_CREDITO' using errcode='22023';
  end if;
  v_resultado:=celevari_private.pix2_motor_observar(c.id);
  -- A second payment of the same QR changes the earlier candidate to review, too.
  if c.txid is not null then
    for item in select id from celevari_private.pix2_creditos_bancarios where ambiente=a.ambiente and txid=c.txid and id<>c.id loop
      perform celevari_private.pix2_motor_observar(item);
    end loop;
  end if;
  return jsonb_build_object('credito_id',c.id,'resultado',v_resultado,'repetido',v_repetido);
end $$;
revoke all on function celevari_private.pix2_motor_importar(uuid,text,text,text,text,text,bigint,timestamptz,jsonb) from public,anon,authenticated,service_role;

-- Narrow backend gateway. A guest, forming student, or admin JWT cannot invoke it.
-- No bank provider is included or enabled; application roles cannot access the ledger.
create function public.pix2_motor_importar(
  p_conexao uuid, p_provedor text, p_conta_hash text, p_evento text,
  p_end_to_end_id text, p_txid text, p_valor_centavos bigint,
  p_recebido_em timestamptz, p_devolucoes jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.jwt()->>'role','')<>'service_role' then
    raise exception 'PIX2_ACESSO_NEGADO' using errcode='42501';
  end if;
  return celevari_private.pix2_motor_importar(p_conexao,p_provedor,p_conta_hash,p_evento,
    p_end_to_end_id,p_txid,p_valor_centavos,p_recebido_em,p_devolucoes);
end $$;
revoke all on function public.pix2_motor_importar(uuid,text,text,text,text,text,bigint,timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.pix2_motor_importar(uuid,text,text,text,text,text,bigint,timestamptz,jsonb) to service_role;
commit;
