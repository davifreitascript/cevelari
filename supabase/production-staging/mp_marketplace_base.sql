-- PRODUÇÃO: implantação aditiva, sem cobranças nem aceites novos. Projeto gspxzzwlpbubbzhxhfpi.
begin;

create schema if not exists mp_marketplace;
create table mp_marketplace.oauth (
  estado_hash text primary key check (estado_hash ~ '^[0-9a-f]{64}$'),
  formando_id uuid not null references public.formandos(id),
  usuario_id uuid not null,
  sessao_id uuid not null,
  verificador text not null check (verificador ~ '^[A-Za-z0-9_-]{43}$'),
  expira_em timestamptz not null default (clock_timestamp()+interval '10 minutes'),
  consumido_em timestamptz,
  finalizado_em timestamptz
);
create table mp_marketplace.conexoes (
  formando_id uuid primary key references public.formandos(id),
  vendedor_id text not null unique check (vendedor_id ~ '^[1-9][0-9]{0,14}$'),
  segredo_id uuid not null unique,
  expira_em timestamptz not null,
  pix_disponivel boolean not null default false,
  ativo boolean not null default true,
  atualizado_em timestamptz not null default clock_timestamp()
);
alter table mp_marketplace.oauth enable row level security;
alter table mp_marketplace.conexoes enable row level security;
revoke all on mp_marketplace.oauth,mp_marketplace.conexoes from public,anon,authenticated;

create function public.mp_marketplace_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; c mp_marketplace.conexoes%rowtype;
begin
  v_id:=public.pix_direto_meu_formando();
  select * into c from mp_marketplace.conexoes where formando_id=v_id;
  return jsonb_build_object('conectada',coalesce(c.ativo and c.expira_em>clock_timestamp(),false),
    'pix_disponivel',coalesce(c.ativo and c.expira_em>clock_timestamp() and c.pix_disponivel,false));
end $$;

create function public.mp_marketplace_iniciar_conta(p_hash text,p_verificador text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=public.pix_direto_meu_formando();
  if public.consultar_meu_aceite_legal() is distinct from true or p_hash !~ '^[0-9a-f]{64}$' or p_verificador !~ '^[A-Za-z0-9_-]{43}$' then return false; end if;
  perform 1 from public.formandos where id=v_id for update;
  if (select count(*) from mp_marketplace.oauth where formando_id=v_id and expira_em>clock_timestamp())>=5 then return false; end if;
  insert into mp_marketplace.oauth(estado_hash,formando_id,usuario_id,sessao_id,verificador)
    values(p_hash,v_id,auth.uid(),(auth.jwt()->>'session_id')::uuid,p_verificador);
  return true;
end $$;

create function public.mp_marketplace_consumir_conta(p_hash text) returns table(verificador text)
language sql security definer set search_path='' as $$
  update mp_marketplace.oauth o set consumido_em=clock_timestamp()
  where o.estado_hash=p_hash and o.consumido_em is null and o.expira_em>clock_timestamp()
   and exists(select 1 from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id
    where f.id=o.formando_id and f.auth_user_id=o.usuario_id and f.arquivado_em is null
    and s.id=o.sessao_id and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()))
  returning o.verificador
$$;

create function public.mp_marketplace_finalizar_conta(p_hash text,p_vendedor text,p_access text,p_refresh text,p_expira timestamptz,p_pix boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare o mp_marketplace.oauth%rowtype; c mp_marketplace.conexoes%rowtype; v_secret uuid; v_json text;
begin
  select * into o from mp_marketplace.oauth where estado_hash=p_hash and consumido_em is not null
    and finalizado_em is null and expira_em>clock_timestamp() for update;
  if not found or p_vendedor !~ '^[1-9][0-9]{0,14}$' or p_access !~ '^APP_USR-\S+$'
    or coalesce(length(p_refresh),0)<1 or p_expira<=clock_timestamp() or p_pix is null then return false; end if;
  perform 1 from public.formandos f join auth.sessions s on s.user_id=f.auth_user_id
    where f.id=o.formando_id and f.auth_user_id=o.usuario_id and f.arquivado_em is null and s.id=o.sessao_id
    and s.aal::text='aal2' and (s.not_after is null or s.not_after>now()) for update of f;
  if not found then return false; end if;
  select * into c from mp_marketplace.conexoes where formando_id=o.formando_id for update;
  -- Não trocar silenciosamente o destinatário de uma conexão existente.
  if found and c.vendedor_id<>p_vendedor then return false; end if;
  if exists(select 1 from mp_marketplace.conexoes where vendedor_id=p_vendedor and formando_id<>o.formando_id) then return false; end if;
  v_json:=jsonb_build_object('access_token',p_access,'refresh_token',p_refresh)::text;
  if c.segredo_id is null then
    v_secret:=vault.create_secret(v_json);
  else
    v_secret:=c.segredo_id;
    perform vault.update_secret(v_secret,v_json);
  end if;
  insert into mp_marketplace.conexoes(formando_id,vendedor_id,segredo_id,expira_em,pix_disponivel,ativo)
    values(o.formando_id,p_vendedor,v_secret,p_expira,p_pix,true)
    on conflict(formando_id) do update set expira_em=excluded.expira_em,pix_disponivel=excluded.pix_disponivel,ativo=true,atualizado_em=clock_timestamp();
  update mp_marketplace.oauth set finalizado_em=clock_timestamp(),verificador=repeat('0',43) where estado_hash=p_hash;
  return true;
end $$;

create function public.mp_marketplace_desconectar() returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=public.pix_direto_meu_formando();
  update mp_marketplace.conexoes set ativo=false,atualizado_em=clock_timestamp() where formando_id=v_id;
  update mp_marketplace.oauth set expira_em=clock_timestamp() where formando_id=v_id and finalizado_em is null and expira_em>clock_timestamp();
  return true;
end $$;

revoke all on function public.mp_marketplace_status(),public.mp_marketplace_iniciar_conta(text,text),public.mp_marketplace_desconectar() from public,anon,authenticated;
grant execute on function public.mp_marketplace_status(),public.mp_marketplace_iniciar_conta(text,text),public.mp_marketplace_desconectar() to authenticated;
revoke all on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean) from public,anon,authenticated;
grant execute on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean) to service_role;


create table mp_marketplace.config (
 id boolean primary key default true check(id),
 percentual_comissao numeric(5,2) not null default 5 check(percentual_comissao between 3 and 7),
 ambiente text not null default 'producao' check(ambiente='producao'),
 onboarding_ativo boolean not null default false,
 checkout_ativo boolean not null default false,
 documentos_vigentes boolean not null default false,
 check(not checkout_ativo or (onboarding_ativo and documentos_vigentes))
);
insert into mp_marketplace.config(id) values(true);
alter table mp_marketplace.config enable row level security;
revoke all on mp_marketplace.config from public,anon,authenticated;
create table mp_marketplace.pagamentos (
  id uuid primary key,
  presente_id uuid not null references public.presentes(id),
  formando_id uuid not null references public.formandos(id),
  vendedor_id text not null,
  segredo_id uuid not null,
  token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$'),
  valor_centavos integer not null check(valor_centavos between 500 and 500000),
  comissao_centavos integer not null check(comissao_centavos>0 and comissao_centavos<valor_centavos),
  nome text not null check(length(nome) between 1 and 120),
  status text not null default 'em_processamento' check(status in ('em_processamento','aguardando_pagamento','pago','cancelado','reembolsado','expirado')),
  pagamento_id text unique,
  qr_code text,
  expira_em timestamptz,
  criado_em timestamptz not null default clock_timestamp()
);
alter table mp_marketplace.pagamentos enable row level security;
revoke all on mp_marketplace.pagamentos from public,anon,authenticated;

create function public.mp_marketplace_reservar(p_id uuid,p_presente uuid,p_hash text,p_nome text,p_valor integer)
returns table(vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare p public.presentes%rowtype; c mp_marketplace.conexoes%rowtype; v_fee integer; v_total numeric;
begin
 if p_hash !~ '^[0-9a-f]{64}$' or p_valor not between 500 and 500000 or length(trim(p_nome)) not between 1 and 120 then return; end if;
 select pr.* into p from public.presentes pr join public.formandos f on f.id=pr.formando_id
   where pr.id=p_presente and pr.ativo and f.publicado and f.arquivado_em is null and pr.valor_meta>0 for update of pr;
 if not found then return; end if;
 select * into c from mp_marketplace.conexoes mc where mc.formando_id=p.formando_id and mc.ativo and mc.pix_disponivel and mc.expira_em>clock_timestamp()+interval '15 minutes' for share;
 if not found then return; end if;
 -- A chave de idempotência existente nunca autoriza outro POST.
 if exists(select 1 from mp_marketplace.pagamentos x where x.id=p_id) then return; end if;
 select coalesce(sum(x.valor_centavos),0) into v_total from mp_marketplace.pagamentos x
   where x.presente_id=p_presente and x.status in ('em_processamento','aguardando_pagamento','pago');
 if v_total+p_valor>p.valor_meta*100 then return; end if;
 select round(p_valor*percentual_comissao/100)::integer into v_fee from mp_marketplace.config where id and checkout_ativo and documentos_vigentes and percentual_comissao between 3 and 7;
 if v_fee is null or v_fee<1 then return; end if;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome)
 values(p_id,p_presente,p.formando_id,c.vendedor_id,c.segredo_id,p_hash,p_valor,v_fee,trim(p_nome));
 return query select c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;

create function public.mp_marketplace_registrar(p_id uuid,p_payment text,p_qr text,p_expira timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_payment !~ '^[1-9][0-9]{0,14}$' or length(p_qr) not between 1 and 2048 or p_expira<=clock_timestamp() then return false; end if;
 update mp_marketplace.pagamentos set pagamento_id=p_payment,qr_code=p_qr,expira_em=p_expira,status='aguardando_pagamento'
 where id=p_id and status='em_processamento' and pagamento_id is null;
 return found;
end $$;

create function public.mp_marketplace_consultar(p_id uuid,p_hash text) returns table(id uuid,status text,valor_centavos integer,comissao_centavos integer,pagamento_id text,vendedor_id text,access_token text,qr_code text,expira_em timestamptz,presente_titulo text,formando_nome text)
language sql security definer set search_path='' as $$
 select x.id,x.status,x.valor_centavos,x.comissao_centavos,x.pagamento_id,x.vendedor_id,
 (s.decrypted_secret::jsonb)->>'access_token',x.qr_code,x.expira_em,p.titulo,f.nome
 from mp_marketplace.pagamentos x join public.presentes p on p.id=x.presente_id join public.formandos f on f.id=x.formando_id
 join vault.decrypted_secrets s on s.id=x.segredo_id where x.id=p_id and x.token_hash=p_hash
$$;
create function public.mp_marketplace_atualizar_status(p_id uuid,p_payment text,p_status text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('pago','cancelado','reembolsado','expirado') then return false; end if;
 update mp_marketplace.pagamentos set status=p_status
 where id=p_id and pagamento_id=p_payment and (status='aguardando_pagamento' or (status='pago' and p_status='reembolsado') or status=p_status);
 return found;
end $$;

revoke all on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer),public.mp_marketplace_registrar(uuid,text,text,timestamptz),public.mp_marketplace_consultar(uuid,text),public.mp_marketplace_atualizar_status(uuid,text,text) from public,anon,authenticated;
grant execute on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer),public.mp_marketplace_registrar(uuid,text,text,timestamptz),public.mp_marketplace_consultar(uuid,text),public.mp_marketplace_atualizar_status(uuid,text,text) to service_role;
create function public.mp_marketplace_disponibilidade(p_presente uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.presentes p join public.formandos f on f.id=p.formando_id
 join mp_marketplace.conexoes c on c.formando_id=f.id where p.id=p_presente and p.ativo and f.publicado
 and f.arquivado_em is null and c.ativo and c.pix_disponivel and c.expira_em>now()+interval '15 minutes')
$$;
revoke all on function public.mp_marketplace_disponibilidade(uuid) from public,anon,authenticated;
grant execute on function public.mp_marketplace_disponibilidade(uuid) to service_role;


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
 select net.http_post(url:='https://gspxzzwlpbubbzhxhfpi.supabase.co/functions/v1/mp-marketplace-prod-conciliar',
 headers:=jsonb_build_object('Content-Type','application/json','X-Marketplace-Worker',token),body:='{}'::jsonb,timeout_milliseconds:=45000) into requisicao;
 return requisicao;
end $$;
revoke all on function mp_marketplace.disparar_conciliacao() from public,anon,authenticated;
revoke all on function public.mp_marketplace_enfileirar(text),public.mp_marketplace_consumir_worker(text),public.mp_marketplace_claim_conciliacao(),public.mp_marketplace_conciliacao_falhou(uuid,uuid,text),public.mp_marketplace_conciliacao_salvar(uuid,uuid,text,text,timestamptz,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function public.mp_marketplace_enfileirar(text),public.mp_marketplace_consumir_worker(text),public.mp_marketplace_claim_conciliacao(),public.mp_marketplace_conciliacao_falhou(uuid,uuid,text),public.mp_marketplace_conciliacao_salvar(uuid,uuid,text,text,timestamptz,integer,text,timestamptz) to service_role;


create table mp_marketplace.aceites_formandos (
 formando_id uuid not null references public.formandos(id),
 termos_versao text not null check(termos_versao='1.6'),
 privacidade_versao text not null check(privacidade_versao='1.6'),
 aceito_em timestamptz not null default clock_timestamp(),
 maior_de_idade_declarado boolean not null check(maior_de_idade_declarado),
 primary key(formando_id,termos_versao,privacidade_versao)
);
create table mp_marketplace.aceites_pagamentos (
 contribuicao_id uuid primary key references mp_marketplace.pagamentos(id),
 termos_versao text not null check(termos_versao='1.6'),
 privacidade_versao text not null check(privacidade_versao='1.6'),
 percentual_comissao numeric(5,2) not null check(percentual_comissao between 3 and 7),
 aceito_em timestamptz not null default clock_timestamp(),
 maior_de_idade_declarado boolean not null check(maior_de_idade_declarado)
);
alter table mp_marketplace.aceites_formandos enable row level security;
alter table mp_marketplace.aceites_pagamentos enable row level security;
revoke all on mp_marketplace.aceites_formandos,mp_marketplace.aceites_pagamentos from public,anon,authenticated;

create function public.mp_marketplace_aceitar(p_termos text,p_privacidade text,p_aceite boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 v_id:=public.pix_direto_meu_formando();
 if not exists(select 1 from mp_marketplace.config where id and onboarding_ativo and documentos_vigentes) then return false; end if;
 if p_termos is distinct from '1.6' or p_privacidade is distinct from '1.6' or p_aceite is distinct from true then return false;end if;
 insert into mp_marketplace.aceites_formandos(formando_id,termos_versao,privacidade_versao,maior_de_idade_declarado)
 values(v_id,p_termos,p_privacidade,true) on conflict do nothing;
 return true;
end $$;
create function public.mp_marketplace_aceite_status() returns boolean
language sql security definer set search_path='' stable as $$
 select exists(select 1 from mp_marketplace.aceites_formandos where formando_id=public.pix_direto_meu_formando() and termos_versao='1.6' and privacidade_versao='1.6')
$$;

create or replace function public.mp_marketplace_iniciar_conta(p_hash text,p_verificador text) returns boolean
language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 v_id:=public.pix_direto_meu_formando();
 if not exists(select 1 from mp_marketplace.config where id and onboarding_ativo and documentos_vigentes) then return false;end if;
 if public.consultar_meu_aceite_legal() is distinct from true or public.mp_marketplace_aceite_status() is distinct from true or p_hash !~ '^[0-9a-f]{64}$' or p_verificador !~ '^[A-Za-z0-9_-]{43}$' then return false; end if;
 perform 1 from public.formandos where id=v_id for update;
 if (select count(*) from mp_marketplace.oauth where formando_id=v_id and expira_em>clock_timestamp())>=5 then return false; end if;
 insert into mp_marketplace.oauth(estado_hash,formando_id,usuario_id,sessao_id,verificador)
 values(p_hash,v_id,auth.uid(),(auth.jwt()->>'session_id')::uuid,p_verificador);
 return true;
end $$;
create or replace function public.mp_marketplace_disponibilidade(p_presente uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.presentes p join public.formandos f on f.id=p.formando_id
 join mp_marketplace.conexoes c on c.formando_id=f.id join mp_marketplace.aceites_formandos a on a.formando_id=f.id
 where p.id=p_presente and p.ativo and f.publicado and f.arquivado_em is null
 and exists(select 1 from mp_marketplace.config where id and checkout_ativo and documentos_vigentes)
 and a.termos_versao='1.6' and a.privacidade_versao='1.6' and c.ativo and c.pix_disponivel and c.expira_em>now()+interval '15 minutes')
$$;
create function public.mp_marketplace_taxa(p_presente uuid) returns numeric
language sql stable security definer set search_path='' as $$
 select percentual_comissao from mp_marketplace.config where id and public.mp_marketplace_disponibilidade(p_presente)
$$;
create function public.mp_marketplace_reservar_v16(p_id uuid,p_presente uuid,p_hash text,p_nome text,p_valor integer,p_termos text,p_privacidade text,p_aceite boolean,p_percentual numeric)
returns table(vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare taxa numeric; r record;
begin
 if p_termos is distinct from '1.6' or p_privacidade is distinct from '1.6' or p_aceite is distinct from true then return;end if;
 select percentual_comissao into taxa from mp_marketplace.config where id and checkout_ativo and documentos_vigentes for share;
 if taxa is null or p_percentual is distinct from taxa or not public.mp_marketplace_disponibilidade(p_presente) then return;end if;
 for r in select * from public.mp_marketplace_reservar(p_id,p_presente,p_hash,p_nome,p_valor) loop
  insert into mp_marketplace.aceites_pagamentos(contribuicao_id,termos_versao,privacidade_versao,percentual_comissao,maior_de_idade_declarado)
  values(p_id,p_termos,p_privacidade,taxa,true);
  vendedor_id:=r.vendedor_id;access_token:=r.access_token;comissao_centavos:=r.comissao_centavos;return next;
 end loop;
end $$;
revoke all on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_aceite_status() from public,anon,authenticated;
grant execute on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_aceite_status() to authenticated;
revoke all on function public.mp_marketplace_taxa(uuid),public.mp_marketplace_reservar_v16(uuid,uuid,text,text,integer,text,text,boolean,numeric) from public,anon,authenticated;
grant execute on function public.mp_marketplace_taxa(uuid),public.mp_marketplace_reservar_v16(uuid,uuid,text,text,integer,text,text,boolean,numeric) to service_role;
revoke execute on function public.mp_marketplace_reservar(uuid,uuid,text,text,integer) from service_role;


create or replace function public.mp_marketplace_reservar(p_id uuid,p_presente uuid,p_hash text,p_nome text,p_valor integer)
returns table(vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare p public.presentes%rowtype; c mp_marketplace.conexoes%rowtype; v_fee integer; v_total numeric;
begin
 if p_hash !~ '^[0-9a-f]{64}$' or p_valor not between 500 and 500000 or length(trim(p_nome)) not between 1 and 120 then return; end if;
 select pr.* into p from public.presentes pr join public.formandos f on f.id=pr.formando_id
   where pr.id=p_presente and pr.ativo and f.publicado and f.arquivado_em is null and pr.valor_meta>0 for update of pr;
 if not found then return; end if;
 select * into c from mp_marketplace.conexoes mc where mc.formando_id=p.formando_id and mc.ativo and mc.pix_disponivel and mc.expira_em>clock_timestamp()+interval '15 minutes' for share;
 if not found then return; end if;
 -- A chave de idempotência existente nunca autoriza outro POST.
 if exists(select 1 from mp_marketplace.pagamentos x where x.id=p_id) then return; end if;
 select coalesce(sum(x.valor_centavos),0) into v_total from mp_marketplace.pagamentos x
   where x.presente_id=p_presente and x.status in ('em_processamento','aguardando_pagamento','pago','em_revisao','em_disputa','reembolso_parcial');
 if v_total+p_valor>p.valor_meta*100 then return; end if;
 select round(p_valor*percentual_comissao/100)::integer into v_fee from mp_marketplace.config where id and checkout_ativo and documentos_vigentes and percentual_comissao between 3 and 7;
 if v_fee is null or v_fee<1 then return; end if;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome)
 values(p_id,p_presente,p.formando_id,c.vendedor_id,c.segredo_id,p_hash,p_valor,v_fee,trim(p_nome));
 return query select c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;


revoke execute on function public.mp_marketplace_atualizar_status(uuid,text,text) from service_role;
-- Cron instalado separadamente depois do deploy, sem linhas de pagamentos.

-- Barreiras de implantação: a versão inicial não permite autorizar seller nem criar cobranças.
revoke execute on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_iniciar_conta(text,text) from authenticated;
revoke execute on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean),public.mp_marketplace_reservar_v16(uuid,uuid,text,text,integer,text,text,boolean,numeric),public.mp_marketplace_registrar(uuid,text,text,timestamptz) from service_role;
revoke all on schema mp_marketplace from public,anon,authenticated;

commit;
