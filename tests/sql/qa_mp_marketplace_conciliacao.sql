-- Aplicar apenas em celevari-homologacao-temporaria após as duas migrações anteriores.
begin;
alter table mp_marketplace.pagamentos
 add column proxima_conciliacao timestamptz not null default (clock_timestamp()+interval '2 minutes'),
 add column lease_id uuid,
 add column lease_expira_em timestamptz,
 add column falhas_conciliacao integer not null default 0 check(falhas_conciliacao>=0),
 add column motivo_conciliacao text,
 add column atualizado_provedor_em timestamptz,
 add column reembolsado_centavos integer not null default 0 check(reembolsado_centavos>=0),
 add column ultima_conciliacao_em timestamptz;
alter table mp_marketplace.pagamentos drop constraint pagamentos_status_check;
alter table mp_marketplace.pagamentos add constraint pagamentos_status_check check(status in ('em_processamento','aguardando_pagamento','pago','cancelado','reembolsado','expirado','em_disputa','reembolso_parcial','em_revisao'));
create index marketplace_pagamentos_conciliar_idx on mp_marketplace.pagamentos(proxima_conciliacao,lease_expira_em);
create table mp_marketplace.fila_webhook (
 pagamento_id text primary key check(pagamento_id ~ '^[1-9][0-9]{0,14}$'),
 recebido_em timestamptz not null default clock_timestamp(),
 processado_em timestamptz
);
create table mp_marketplace.autorizacoes_worker(
 hash bytea primary key, expira_em timestamptz not null
);
alter table mp_marketplace.fila_webhook enable row level security;
alter table mp_marketplace.autorizacoes_worker enable row level security;
revoke all on mp_marketplace.fila_webhook,mp_marketplace.autorizacoes_worker from public,anon,authenticated;

-- A notificação é somente um aviso. O conteúdo não define status financeiro.
create function public.mp_marketplace_enfileirar(p_pagamento text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_pagamento is null or p_pagamento !~ '^[1-9][0-9]{0,14}$' then return false;end if;
 insert into mp_marketplace.fila_webhook(pagamento_id) values(p_pagamento)
 on conflict(pagamento_id) do update set recebido_em=clock_timestamp(),processado_em=null;
 update mp_marketplace.pagamentos set proxima_conciliacao=least(proxima_conciliacao,clock_timestamp()) where pagamento_id=p_pagamento;
 return true;
end $$;

create function public.mp_marketplace_consumir_worker(p_token text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false;end if;
 delete from mp_marketplace.autorizacoes_worker where hash=extensions.digest(p_token,'sha256') and expira_em>clock_timestamp();
 return found;
end $$;

create function public.mp_marketplace_claim_conciliacao()
returns table(id uuid,lease uuid,vendedor_id text,pagamento_id text,valor_centavos integer,comissao_centavos integer,access_token text)
language sql security definer set search_path='' as $$
 with candidatos as (
  select p.id from mp_marketplace.pagamentos p
  where (p.lease_expira_em is null or p.lease_expira_em<=clock_timestamp())
    and (p.proxima_conciliacao<=clock_timestamp() or exists(select 1 from mp_marketplace.fila_webhook q where q.pagamento_id=p.pagamento_id and q.processado_em is null))
  order by p.proxima_conciliacao,p.id limit 2 for update of p skip locked
 ), marcados as (
  update mp_marketplace.pagamentos p set lease_id=pg_catalog.gen_random_uuid(),lease_expira_em=clock_timestamp()+interval '90 seconds'
  from candidatos c where p.id=c.id returning p.*
 )
 select p.id,p.lease_id,p.vendedor_id,p.pagamento_id,p.valor_centavos,p.comissao_centavos,(v.decrypted_secret::jsonb)->>'access_token'
 from marcados p left join vault.decrypted_secrets v on v.id=p.segredo_id
$$;

-- Nunca liberar reserva por ausência na busca ou erro HTTP; retentar com espera.
create function public.mp_marketplace_conciliacao_falhou(p_id uuid,p_lease uuid,p_motivo text) returns boolean
language plpgsql security definer set search_path='' as $$
declare inicio timestamptz;
begin
 select lease_expira_em-interval '90 seconds' into inicio from mp_marketplace.pagamentos where id=p_id and lease_id=p_lease for update;
 if not found then return false;end if;
 if p_motivo is null or p_motivo not in ('conta_invalida','consulta_indisponivel','nao_localizado','divergencia','estado_desconhecido') then return false; end if;
 update mp_marketplace.pagamentos set falhas_conciliacao=falhas_conciliacao+1,motivo_conciliacao=p_motivo,
  proxima_conciliacao=clock_timestamp()+make_interval(mins=>least(1440,2^(least(falhas_conciliacao,9)+1))::integer),
  lease_id=null,lease_expira_em=null
 where id=p_id and lease_id=p_lease and lease_expira_em>clock_timestamp();
 if not found then return false;end if;
 -- Consome apenas o aviso anterior ao novo backoff. Notificação posterior pode antecipar novamente.
 update mp_marketplace.fila_webhook q set processado_em=clock_timestamp()
 from mp_marketplace.pagamentos p where p.id=p_id and q.pagamento_id=p.pagamento_id and q.processado_em is null and q.recebido_em<=inicio;
 return true;
end $$;

create function public.mp_marketplace_conciliacao_salvar(p_id uuid,p_lease uuid,p_payment text,p_status text,p_atualizado timestamptz,p_reembolso integer,p_qr text,p_expira timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
declare v mp_marketplace.pagamentos%rowtype; agora timestamptz:=clock_timestamp();
begin
 if p_payment is null or p_payment !~ '^[1-9][0-9]{0,14}$' or p_status is null or p_status not in ('aguardando_pagamento','pago','cancelado','reembolsado','reembolso_parcial','em_disputa','em_revisao') or p_atualizado is null or p_atualizado>agora+interval '5 minutes' then return false; end if;
 select * into v from mp_marketplace.pagamentos where id=p_id and lease_id=p_lease and lease_expira_em>agora for update;
 if not found or (v.pagamento_id is not null and v.pagamento_id<>p_payment) or p_reembolso is null or p_reembolso<0 or p_reembolso>v.valor_centavos then return false;end if;
 -- Datas do provedor impedem que mensagens atrasadas revertam estado mais recente.
 if v.atualizado_provedor_em is not null and (p_atualizado<v.atualizado_provedor_em or (p_atualizado=v.atualizado_provedor_em and (p_status<>v.status or p_reembolso<>v.reembolsado_centavos))) then return false;end if;
 if v.status in ('pago','reembolsado','reembolso_parcial','em_disputa') and p_status='aguardando_pagamento' then return false;end if;
 if v.status='reembolsado' and p_status<>'reembolsado' then return false;end if;
 if p_status='aguardando_pagamento' and (p_qr is null or length(p_qr) not between 1 and 2048 or p_expira is null) then return false;end if;
 update mp_marketplace.pagamentos set pagamento_id=p_payment,status=p_status,reembolsado_centavos=p_reembolso,
  qr_code=case when p_status='aguardando_pagamento' then p_qr else null end,expira_em=coalesce(p_expira,expira_em),
  atualizado_provedor_em=p_atualizado,ultima_conciliacao_em=agora,falhas_conciliacao=0,motivo_conciliacao=null,
  lease_id=null,lease_expira_em=null,
  proxima_conciliacao=agora+case when p_status in ('aguardando_pagamento','em_revisao','em_disputa') then interval '2 minutes' else interval '1 day' end
 where id=p_id;
 update mp_marketplace.fila_webhook set processado_em=agora where pagamento_id=p_payment and recebido_em<=v.lease_expira_em-interval '90 seconds';
 return true;
end $$;

-- O cron não transporta uma credencial permanente. Não chama o provedor se não há trabalho.
create function mp_marketplace.disparar_conciliacao() returns bigint
language plpgsql security definer set search_path='' as $$
declare token text; requisicao bigint;
begin
 delete from mp_marketplace.autorizacoes_worker where expira_em<=clock_timestamp();
 if not exists(select 1 from mp_marketplace.pagamentos p where (p.lease_expira_em is null or p.lease_expira_em<=clock_timestamp()) and (p.proxima_conciliacao<=clock_timestamp() or exists(select 1 from mp_marketplace.fila_webhook q where q.pagamento_id=p.pagamento_id and q.processado_em is null))) then return null;end if;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into mp_marketplace.autorizacoes_worker values(extensions.digest(token,'sha256'),clock_timestamp()+interval '90 seconds');
 select net.http_post(url:='https://lutsejvjiinjvzgrjtrw.supabase.co/functions/v1/mp-marketplace-conciliar',
 headers:=jsonb_build_object('Content-Type','application/json','X-Marketplace-Worker',token),body:='{}'::jsonb,timeout_milliseconds:=45000) into requisicao;
 return requisicao;
end $$;
revoke all on function mp_marketplace.disparar_conciliacao() from public,anon,authenticated;
revoke all on function public.mp_marketplace_enfileirar(text),public.mp_marketplace_consumir_worker(text),public.mp_marketplace_claim_conciliacao(),public.mp_marketplace_conciliacao_falhou(uuid,uuid,text),public.mp_marketplace_conciliacao_salvar(uuid,uuid,text,text,timestamptz,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function public.mp_marketplace_enfileirar(text),public.mp_marketplace_consumir_worker(text),public.mp_marketplace_claim_conciliacao(),public.mp_marketplace_conciliacao_falhou(uuid,uuid,text),public.mp_marketplace_conciliacao_salvar(uuid,uuid,text,text,timestamptz,integer,text,timestamptz) to service_role;
commit;
