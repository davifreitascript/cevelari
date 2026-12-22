begin;

-- Stage 4: private ledger only. No data ingestion endpoint, no public status mutation.
create table celevari_private.pix2_conexoes_bancarias (
  id uuid primary key default gen_random_uuid(),
  formando_id uuid not null references public.formandos(id) on delete restrict,
  chave_id uuid not null references public.formandos_chaves_pix(id) on delete restrict,
  chave_atualizada_em timestamptz not null,
  ambiente text not null check (ambiente in ('teste','producao')),
  provedor text not null check (provedor ~ '^[a-z0-9_-]{1,64}$'),
  modalidade text not null check (modalidade in ('api_pix','open_finance')),
  conta_ref_hash text not null check (conta_ref_hash ~ '^[a-f0-9]{64}$'),
  estado text not null default 'pendente' check (estado in ('pendente','ativa','suspensa','revogada')),
  validada_em timestamptz,
  autorizacao_ate timestamptz,
  criado_em timestamptz not null default now(),
  check (estado <> 'ativa' or (validada_em is not null and autorizacao_ate is not null and autorizacao_ate > validada_em)),
  unique(id,ambiente,conta_ref_hash),
  unique(id,ambiente)
);

-- Events may be notifications, but are not by themselves proof of settlement.
-- The digest is computed by the future authenticated adapter; raw bank payloads are not stored.
create table celevari_private.pix2_eventos_bancarios (
  id uuid primary key default gen_random_uuid(),
  conexao_id uuid not null,
  ambiente text not null check (ambiente in ('teste','producao')),
  evento_externo_id text not null check (length(evento_externo_id) between 1 and 200),
  tipo text not null check (tipo in ('notificacao','consulta','devolucao','revogacao')),
  payload_sha256 text not null check (payload_sha256 ~ '^[a-f0-9]{64}$'),
  recebido_em timestamptz not null default now(),
  foreign key(conexao_id,ambiente) references celevari_private.pix2_conexoes_bancarias(id,ambiente) on delete restrict,
  unique(conexao_id,evento_externo_id),
  unique(id,conexao_id,ambiente)
);

-- An eventual adapter must populate this table ONLY from an independent, authenticated
-- provider query that identifies an incoming settled credit. Do not accept guest data.
create table celevari_private.pix2_creditos_bancarios (
  id uuid primary key default gen_random_uuid(),
  conexao_id uuid not null,
  ambiente text not null check (ambiente in ('teste','producao')),
  conta_ref_hash text not null check (conta_ref_hash ~ '^[a-f0-9]{64}$'),
  evento_consulta_id uuid not null,
  end_to_end_id text not null,
  txid text check (txid is null or txid ~ '^[A-Za-z0-9]{1,25}$'),
  valor_centavos bigint not null check (valor_centavos between 1 and 999999999999),
  recebido_em timestamptz not null,
  consultado_em timestamptz not null,
  criado_em timestamptz not null default now(),
  check (consultado_em >= recebido_em),
  check ((ambiente='producao' and end_to_end_id ~ '^E[A-Za-z0-9]{31}$') or
         (ambiente='teste' and end_to_end_id ~ '^TESTE-[A-Za-z0-9]{8,40}$')),
  foreign key(conexao_id,ambiente,conta_ref_hash) references celevari_private.pix2_conexoes_bancarias(id,ambiente,conta_ref_hash) on delete restrict,
  foreign key(evento_consulta_id,conexao_id,ambiente) references celevari_private.pix2_eventos_bancarios(id,conexao_id,ambiente) on delete restrict,
  unique(ambiente,end_to_end_id),
  unique(id,ambiente)
);
create index pix2_credito_txid_idx on celevari_private.pix2_creditos_bancarios(ambiente,txid) where txid is not null;

-- Multiple partial returns may be registered; any return forces review.
create table celevari_private.pix2_devolucoes_bancarias (
  id uuid primary key default gen_random_uuid(),
  credito_id uuid not null,
  ambiente text not null check (ambiente in ('teste','producao')),
  referencia_devolucao text not null check (length(referencia_devolucao) between 1 and 100),
  valor_centavos bigint not null check (valor_centavos between 1 and 999999999999),
  ocorrido_em timestamptz not null,
  criado_em timestamptz not null default now(),
  foreign key(credito_id,ambiente) references celevari_private.pix2_creditos_bancarios(id,ambiente) on delete restrict,
  unique(ambiente,referencia_devolucao)
);

-- Store observations, not financial confirmations. A subsequent evaluation is a new row.
create table celevari_private.pix2_conciliacoes (
  id uuid primary key default gen_random_uuid(),
  credito_id uuid not null references celevari_private.pix2_creditos_bancarios(id) on delete restrict,
  contribuicao_id uuid references public.contribuicoes_pix_direto(id) on delete restrict,
  resultado text not null check (resultado in (
    'candidato','consulta_nao_validada','conexao_indisponivel','sem_txid','txid_desconhecido',
    'recebedor_divergente','valor_divergente','pagamento_fora_prazo','referencia_ja_utilizada',
    'transacao_indisponivel','integridade_nao_verificada','devolucao_identificada','multiplos_creditos'
  )),
  avaliado_em timestamptz not null default now(),
  check (resultado <> 'candidato' or contribuicao_id is not null)
);
create index pix2_conciliacoes_credito_idx on celevari_private.pix2_conciliacoes(credito_id,avaliado_em desc);
create index pix2_conciliacoes_contribuicao_idx on celevari_private.pix2_conciliacoes(contribuicao_id);

-- Append-only minimal audit, no raw credential, token, account number or bank response.
create table celevari_private.pix2_auditoria (
  id uuid primary key default gen_random_uuid(),
  entidade text not null check (entidade in ('conexao','evento','credito','devolucao','conciliacao')),
  entidade_id uuid not null,
  acao text not null check (acao in ('registrado','estado_alterado')),
  ocorrido_em timestamptz not null default now()
);

alter table celevari_private.pix2_conexoes_bancarias enable row level security;
alter table celevari_private.pix2_eventos_bancarios enable row level security;
alter table celevari_private.pix2_creditos_bancarios enable row level security;
alter table celevari_private.pix2_devolucoes_bancarias enable row level security;
alter table celevari_private.pix2_conciliacoes enable row level security;
alter table celevari_private.pix2_auditoria enable row level security;
revoke all on celevari_private.pix2_conexoes_bancarias,celevari_private.pix2_eventos_bancarios,
  celevari_private.pix2_creditos_bancarios,celevari_private.pix2_devolucoes_bancarias,
  celevari_private.pix2_conciliacoes,celevari_private.pix2_auditoria
  from public,anon,authenticated,service_role;

-- Even privileged integration code must not overwrite evidence.
create function celevari_private.pix2_ledger_immutavel() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'PIX2_LEDGER_IMUTAVEL' using errcode='22023';
end $$;
revoke all on function celevari_private.pix2_ledger_immutavel() from public,anon,authenticated,service_role;
create trigger pix2_evento_imutavel before update or delete on celevari_private.pix2_eventos_bancarios for each row execute function celevari_private.pix2_ledger_immutavel();
create trigger pix2_credito_imutavel before update or delete on celevari_private.pix2_creditos_bancarios for each row execute function celevari_private.pix2_ledger_immutavel();
create trigger pix2_devolucao_imutavel before update or delete on celevari_private.pix2_devolucoes_bancarias for each row execute function celevari_private.pix2_ledger_immutavel();
create trigger pix2_conciliacao_imutavel before update or delete on celevari_private.pix2_conciliacoes for each row execute function celevari_private.pix2_ledger_immutavel();
create trigger pix2_auditoria_imutavel before update or delete on celevari_private.pix2_auditoria for each row execute function celevari_private.pix2_ledger_immutavel();

-- Connection identity cannot be reassigned: a different account/key or renewed consent
-- requires a new record. Only state changes are allowed; revocation is terminal.
create function celevari_private.pix2_proteger_conexao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='DELETE' then raise exception 'PIX2_CONEXAO_IMUTAVEL' using errcode='22023'; end if;
  if (to_jsonb(new)-array['estado','validada_em','autorizacao_ate']) is distinct from
     (to_jsonb(old)-array['estado','validada_em','autorizacao_ate']) or
     old.estado='revogada' or
     (old.estado<>'pendente' and (new.validada_em is distinct from old.validada_em or new.autorizacao_ate is distinct from old.autorizacao_ate))
     or (old.estado<>'pendente' and new.estado='pendente') then
    raise exception 'PIX2_CONEXAO_IMUTAVEL' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function celevari_private.pix2_proteger_conexao() from public,anon,authenticated,service_role;
create trigger pix2_proteger_conexao before update or delete on celevari_private.pix2_conexoes_bancarias for each row execute function celevari_private.pix2_proteger_conexao();

create function celevari_private.pix2_auditar_ledger() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into celevari_private.pix2_auditoria(entidade,entidade_id,acao)
  values(tg_argv[0],new.id,case when tg_op='INSERT' then 'registrado' else 'estado_alterado' end);
  return new;
end $$;
revoke all on function celevari_private.pix2_auditar_ledger() from public,anon,authenticated,service_role;
create trigger pix2_auditar_conexao after insert or update on celevari_private.pix2_conexoes_bancarias for each row execute function celevari_private.pix2_auditar_ledger('conexao');
create trigger pix2_auditar_evento after insert on celevari_private.pix2_eventos_bancarios for each row execute function celevari_private.pix2_auditar_ledger('evento');
create trigger pix2_auditar_credito after insert on celevari_private.pix2_creditos_bancarios for each row execute function celevari_private.pix2_auditar_ledger('credito');
create trigger pix2_auditar_devolucao after insert on celevari_private.pix2_devolucoes_bancarias for each row execute function celevari_private.pix2_auditar_ledger('devolucao');
create trigger pix2_auditar_conciliacao after insert on celevari_private.pix2_conciliacoes for each row execute function celevari_private.pix2_auditar_ledger('conciliacao');

-- Pure decision rules. Null never qualifies a credit.
create function celevari_private.pix2_classificar_fatos(
  consulta_valida boolean, conexao_valida boolean, tem_txid boolean, txid_encontrado boolean,
  recebedor_valido boolean, valor_valido boolean, prazo_valido boolean, referencia_livre boolean,
  transacao_disponivel boolean, integridade_valida boolean, sem_devolucao boolean, credito_unico boolean
) returns text language sql immutable set search_path = '' as $$
select case
  when consulta_valida is not true then 'consulta_nao_validada'
  when conexao_valida is not true then 'conexao_indisponivel'
  when tem_txid is not true then 'sem_txid'
  when txid_encontrado is not true then 'txid_desconhecido'
  when recebedor_valido is not true then 'recebedor_divergente'
  when valor_valido is not true then 'valor_divergente'
  when prazo_valido is not true then 'pagamento_fora_prazo'
  when referencia_livre is not true then 'referencia_ja_utilizada'
  when transacao_disponivel is not true then 'transacao_indisponivel'
  when integridade_valida is not true then 'integridade_nao_verificada'
  when sem_devolucao is not true then 'devolucao_identificada'
  when credito_unico is not true then 'multiplos_creditos'
  else 'candidato'
end
$$;
revoke all on function celevari_private.pix2_classificar_fatos(boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;

-- This evaluator is read-only and not an RPC. A candidate is not a paid transaction.
-- Future finalization must recheck all predicates under locks, including newly arrived
-- credits, returns, cancellation and existing bank references, in one DB transaction.
create function celevari_private.pix2_avaliar_credito(p_credito uuid)
returns table(contribuicao_id uuid,resultado text)
language sql stable set search_path = '' as $$
select d.id, celevari_private.pix2_classificar_fatos(
  e.tipo='consulta' and e.recebido_em<=c.consultado_em,
  a.estado='ativa' and a.validada_em<=c.recebido_em and c.consultado_em<a.autorizacao_ate and now()<a.autorizacao_ate,
  c.txid is not null,
  d.id is not null,
  a.formando_id=d.formando_id and a.chave_id=d.chave_id and a.chave_atualizada_em=d.chave_atualizada_em,
  c.valor_centavos=d.valor_centavos,
  c.recebido_em>=d.criado_em and c.recebido_em<d.criado_em+interval '48 hours',
  not exists(select 1 from public.contribuicoes_pix_direto ja where ja.ambiente=c.ambiente and ja.referencia_bancaria=c.end_to_end_id),
  d.status='aguardando_pagamento' and not exists(select 1 from public.pix_direto_revisoes rev where rev.contribuicao_id=d.id),
  case when d.id is not null and s.legado is false then celevari_private.pix2_integridade_valida(d) else false end,
  not exists(select 1 from celevari_private.pix2_devolucoes_bancarias dev where dev.credito_id=c.id),
  not exists(select 1 from celevari_private.pix2_creditos_bancarios outro where outro.ambiente=c.ambiente and outro.txid=c.txid and outro.id<>c.id)
)
from celevari_private.pix2_creditos_bancarios c
join celevari_private.pix2_conexoes_bancarias a on a.id=c.conexao_id
join celevari_private.pix2_eventos_bancarios e on e.id=c.evento_consulta_id
left join public.contribuicoes_pix_direto d on d.ambiente=c.ambiente and d.txid=c.txid
left join celevari_private.pix2_integridade s on s.contribuicao_id=d.id
where c.id=p_credito
$$;
revoke all on function celevari_private.pix2_avaliar_credito(uuid) from public,anon,authenticated,service_role;

commit;
