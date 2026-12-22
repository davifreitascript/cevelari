begin;
-- Pix 2.0: migration additive. Execute only after staging validation.
-- Hold writes during the legacy snapshot and installation of the signing trigger.
lock table public.contribuicoes_pix_direto in share row exclusive mode;

create table celevari_private.pix2_chaves (
  versao integer primary key check (versao > 0),
  vault_id uuid not null unique,
  criado_em timestamptz not null default now()
);
create table celevari_private.pix2_integridade (
  contribuicao_id uuid primary key references public.contribuicoes_pix_direto(id) on delete restrict,
  versao integer references celevari_private.pix2_chaves(versao) on delete restrict,
  assinatura bytea,
  legado boolean not null default false,
  criado_em timestamptz not null default now(),
  check ((legado and versao is null and assinatura is null) or
    (not legado and versao is not null and assinatura is not null and octet_length(assinatura)=32))
);
alter table celevari_private.pix2_chaves enable row level security;
alter table celevari_private.pix2_integridade enable row level security;
revoke all on celevari_private.pix2_chaves, celevari_private.pix2_integridade from public, anon, authenticated, service_role;

-- Record historical classification explicitly; never manufacture signatures for old records.
insert into celevari_private.pix2_integridade(contribuicao_id,legado)
select id,true from public.contribuicoes_pix_direto;

-- Unique bearer tokens across contributions, including historical ones.
-- Existing duplicates cause the migration to abort (no destructive cleanup).
create unique index pix2_recuperacao_hash_unico on public.contribuicoes_pix_direto(recuperacao_hash);

-- Key generation is in the DB; only UUIDs are retained outside Vault.
-- New versions never overwrite old key material. Latest version signs future rows.
create function celevari_private.pix2_rotacionar_chave() returns integer
language plpgsql security definer set search_path = '' as $$
declare v integer; s uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('celevari:pix2:rotacao',0));
  select coalesce(max(versao),0)+1 into v from celevari_private.pix2_chaves;
  s := vault.create_secret(pg_catalog.encode(extensions.gen_random_bytes(32),'hex'),
     'celevari_pix2_hmac_v'||v::text, 'Celevari Pix 2.0 HMAC version '||v::text);
  insert into celevari_private.pix2_chaves(versao,vault_id) values(v,s);
  return v;
end $$;
revoke all on function celevari_private.pix2_rotacionar_chave() from public,anon,authenticated,service_role;
do $$ begin perform celevari_private.pix2_rotacionar_chave(); end $$;

-- Canonical v1 payload. Fixed field order, JSON escaping, explicit UTC-independent
-- timestamps represented as integer microseconds since Unix epoch. No mutable status.
create function celevari_private.pix2_payload(d public.contribuicoes_pix_direto, v integer)
returns bytea language sql stable set search_path = '' as $$
select pg_catalog.convert_to(pg_catalog.jsonb_build_array(
  'celevari.pix.integridade.v1',v,d.id,d.txid,d.presente_id,d.formando_id,
  d.presente_titulo,d.formando_nome,d.nome_contribuinte,d.valor_centavos,
  d.ambiente,d.recuperacao_hash,d.chave_id,d.chave_snapshot,d.titular_snapshot,
  d.cidade_snapshot,(extract(epoch from d.chave_atualizada_em)*1000000)::bigint,
  (extract(epoch from d.criado_em)*1000000)::bigint,
  (extract(epoch from (d.criado_em+interval '48 hours'))*1000000)::bigint
)::text,'UTF8')
$$;
revoke all on function celevari_private.pix2_payload(public.contribuicoes_pix_direto,integer) from public,anon,authenticated,service_role;

create function celevari_private.pix2_hmac(d public.contribuicoes_pix_direto, v integer)
returns bytea language plpgsql stable security definer set search_path = '' as $$
declare k text;
begin
  select s.decrypted_secret into k from celevari_private.pix2_chaves c
    join vault.decrypted_secrets s on s.id=c.vault_id where c.versao=v;
  if k is null or k !~ '^[0-9a-f]{64}$' then
    raise exception 'PIX_INTEGRIDADE_INDISPONIVEL' using errcode='22023';
  end if;
  return extensions.hmac(celevari_private.pix2_payload(d,v),pg_catalog.decode(k,'hex'),'sha256');
end $$;
revoke all on function celevari_private.pix2_hmac(public.contribuicoes_pix_direto,integer) from public,anon,authenticated,service_role;

create function celevari_private.pix2_integridade_valida(d public.contribuicoes_pix_direto)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare r celevari_private.pix2_integridade%rowtype;
begin
  select * into r from celevari_private.pix2_integridade where contribuicao_id=d.id;
  if not found then return false; end if;
  if r.legado then return true; end if;
  return coalesce(r.assinatura=celevari_private.pix2_hmac(d,r.versao),false);
end $$;
revoke all on function celevari_private.pix2_integridade_valida(public.contribuicoes_pix_direto) from public,anon,authenticated,service_role;

create function celevari_private.pix2_assinar_insercao() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  select max(versao) into v from celevari_private.pix2_chaves;
  if v is null then raise exception 'PIX_INTEGRIDADE_INDISPONIVEL' using errcode='22023'; end if;
  insert into celevari_private.pix2_integridade(contribuicao_id,versao,assinatura)
    values(new.id,v,celevari_private.pix2_hmac(new,v));
  return new;
end $$;
revoke all on function celevari_private.pix2_assinar_insercao() from public,anon,authenticated,service_role;
create trigger pix2_assinar_insercao after insert on public.contribuicoes_pix_direto
for each row execute function celevari_private.pix2_assinar_insercao();

-- Preserve the original immutable-record trigger; add verification before any update.
create function celevari_private.pix2_verificar_atualizacao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not celevari_private.pix2_integridade_valida(old) or
     not celevari_private.pix2_integridade_valida(new) then
    raise exception 'PIX_INTEGRIDADE_INVALIDA' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function celevari_private.pix2_verificar_atualizacao() from public,anon,authenticated,service_role;
create trigger pix2_verificar_atualizacao before update on public.contribuicoes_pix_direto
for each row execute function celevari_private.pix2_verificar_atualizacao();

-- Keep original RPC name and contract (including 48h display validity and key authorization).
-- Consultation and idempotent retries now fail closed if integrity verification fails.
CREATE OR REPLACE FUNCTION public.pix_direto_consultar_interno(p_id uuid, p_token_hash text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'contribuicao_id',d.id,'ambiente',d.ambiente,'status',public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),
    'pix_expira_em',d.criado_em+interval '48 hours','valor_centavos',d.valor_centavos,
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
  WHERE cfg.id AND d.id=p_id AND d.recuperacao_hash=p_token_hash
    AND celevari_private.pix2_integridade_valida(d)
$function$
;
revoke execute on function public.pix_direto_consultar_interno(uuid,text) from public,anon,authenticated;
grant execute on function public.pix_direto_consultar_interno(uuid,text) to service_role;
-- Explicitly maintain the legacy confirmation cutover.
revoke execute on function public.confirmar_pix_direto_assistido(uuid,boolean),public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean) from public,anon,authenticated,service_role;

commit;
