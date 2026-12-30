-- Produção: adicionar OAuth e saldo informativo, com checkout ainda bloqueado.
begin;
alter table mp_marketplace.conexoes add column renovacao_lease uuid, add column renovacao_em timestamptz, add column reautorizacao_necessaria boolean not null default false;
alter table mp_marketplace.config add column documentos_publicados_em timestamptz;
create or replace function public.mp_marketplace_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; c mp_marketplace.conexoes%rowtype; cfg mp_marketplace.config%rowtype;
begin
 v_id:=public.pix_direto_meu_formando();
 select * into c from mp_marketplace.conexoes where formando_id=v_id;
 select * into cfg from mp_marketplace.config where id;
 return jsonb_build_object('conectada',coalesce(c.ativo and c.expira_em>clock_timestamp() and not c.reautorizacao_necessaria,false),
 'pix_disponivel',coalesce(c.ativo and c.expira_em>clock_timestamp() and c.pix_disponivel and not c.reautorizacao_necessaria,false),
 'reautorizacao_necessaria',coalesce(c.reautorizacao_necessaria or (c.ativo and c.expira_em<=clock_timestamp()),false),
 'aceite_marketplace',exists(select 1 from mp_marketplace.aceites_formandos a where a.formando_id=v_id and a.termos_versao='1.6' and a.privacidade_versao='1.6'),
 'onboarding_disponivel',coalesce(cfg.onboarding_ativo and cfg.documentos_vigentes,false),'checkout_disponivel',false);
end $$;
create or replace function public.mp_marketplace_finalizar_conta(p_hash text,p_vendedor text,p_access text,p_refresh text,p_expira timestamptz,p_pix boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare o mp_marketplace.oauth%rowtype; c mp_marketplace.conexoes%rowtype; v_secret uuid; v_json text;
begin
  if not exists(select 1 from mp_marketplace.config where id and onboarding_ativo and documentos_vigentes) then return false;end if;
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
  if found and (c.vendedor_id<>p_vendedor or c.renovacao_lease is not null) then return false; end if;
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
    on conflict(formando_id) do update set expira_em=excluded.expira_em,pix_disponivel=excluded.pix_disponivel,ativo=true,reautorizacao_necessaria=false,renovacao_lease=null,renovacao_em=null,atualizado_em=clock_timestamp();
  update mp_marketplace.oauth set finalizado_em=clock_timestamp(),verificador=repeat('0',43) where estado_hash=p_hash;
  return true;
end $$;


-- Tokens de refresh de uso concorrente não são repetidos após resposta incerta.
create function public.mp_marketplace_claim_renovacao()
returns table(formando_id uuid,lease uuid,vendedor_id text,refresh_token text)
language sql security definer set search_path='' as $$
 with c as (
  select x.formando_id from mp_marketplace.conexoes x
  where x.renovacao_lease is null and not x.reautorizacao_necessaria and x.expira_em<=now()+interval '7 days'
  and (x.ativo or exists(select 1 from mp_marketplace.pagamentos p where p.formando_id=x.formando_id and p.status in ('em_processamento','aguardando_pagamento','pago','em_disputa','reembolso_parcial','em_revisao')))
  and not exists(select 1 from mp_marketplace.oauth o where o.formando_id=x.formando_id and o.finalizado_em is null and o.expira_em>now())
  order by x.expira_em limit 1 for update of x skip locked
 ), u as (update mp_marketplace.conexoes x set renovacao_lease=gen_random_uuid(),renovacao_em=clock_timestamp() from c where c.formando_id=x.formando_id returning x.*)
 select u.formando_id,u.renovacao_lease,u.vendedor_id,(v.decrypted_secret::jsonb)->>'refresh_token' from u join vault.decrypted_secrets v on v.id=u.segredo_id
$$;
create function public.mp_marketplace_salvar_renovacao(p_id uuid,p_lease uuid,p_access text,p_refresh text,p_expira timestamptz,p_pix boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare c mp_marketplace.conexoes%rowtype;
begin
 select * into c from mp_marketplace.conexoes where formando_id=p_id and renovacao_lease=p_lease and renovacao_em>clock_timestamp()-interval '2 minutes' for update;
 if not found or p_access is null or p_access !~ '^APP_USR-\S+$' or coalesce(length(p_refresh),0)<1 or p_expira is null or p_expira<=clock_timestamp() or p_pix is null then return false;end if;
 perform vault.update_secret(c.segredo_id,jsonb_build_object('access_token',p_access,'refresh_token',p_refresh)::text);
 update mp_marketplace.conexoes set expira_em=p_expira,pix_disponivel=p_pix,renovacao_lease=null,renovacao_em=null,reautorizacao_necessaria=false,atualizado_em=clock_timestamp() where formando_id=p_id;
 return true;
end $$;
create function public.mp_marketplace_falha_renovacao(p_id uuid,p_lease uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update mp_marketplace.conexoes set renovacao_lease=null,renovacao_em=null,reautorizacao_necessaria=true where formando_id=p_id and renovacao_lease=p_lease;
 return found;
end $$;
-- Faz o cron detectar expiração de leases sem repetir um refresh possivelmente consumido.
create or replace function mp_marketplace.disparar_conciliacao() returns bigint
language plpgsql security definer set search_path='' as $$
declare token text; requisicao bigint;
begin
 delete from mp_marketplace.autorizacoes_worker where expira_em<=clock_timestamp();
 update mp_marketplace.conexoes set renovacao_lease=null,renovacao_em=null,reautorizacao_necessaria=true where renovacao_lease is not null and renovacao_em<=clock_timestamp()-interval '2 minutes';
 if not exists(select 1 from mp_marketplace.pagamentos p where (p.lease_expira_em is null or p.lease_expira_em<=clock_timestamp()) and (p.proxima_conciliacao<=clock_timestamp() or exists(select 1 from mp_marketplace.fila_webhook q where q.pagamento_id=p.pagamento_id and q.processado_em is null)))
 and not exists(select 1 from mp_marketplace.conexoes x where x.renovacao_lease is null and not x.reautorizacao_necessaria and x.expira_em<=now()+interval '7 days' and (x.ativo or exists(select 1 from mp_marketplace.pagamentos p where p.formando_id=x.formando_id and p.status in ('em_processamento','aguardando_pagamento','pago','em_disputa','reembolso_parcial','em_revisao'))) and not exists(select 1 from mp_marketplace.oauth o where o.formando_id=x.formando_id and o.finalizado_em is null and o.expira_em>now())) then return null;end if;
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into mp_marketplace.autorizacoes_worker values(extensions.digest(token,'sha256'),clock_timestamp()+interval '90 seconds');
 select net.http_post(url:='https://gspxzzwlpbubbzhxhfpi.supabase.co/functions/v1/mp-marketplace-prod-conciliar',headers:=jsonb_build_object('Content-Type','application/json','X-Marketplace-Worker',token),body:='{}'::jsonb,timeout_milliseconds:=45000) into requisicao;
 return requisicao;
end $$;
-- Consolidado de contribuições, não representa saldo disponível em conta.
create function mp_marketplace.resumo(p_formando uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
 'aprovado_centavos',coalesce(sum(valor_centavos) filter(where status='pago'),0)+coalesce(sum(valor_centavos-reembolsado_centavos) filter(where status='reembolso_parcial'),0),
 'pendente_centavos',coalesce(sum(valor_centavos) filter(where status in ('em_processamento','aguardando_pagamento','em_revisao')),0),
 'disputa_centavos',coalesce(sum(valor_centavos) filter(where status='em_disputa'),0),
 'reembolsado_centavos',coalesce(sum(reembolsado_centavos),0),
 'comissao_prevista_centavos',coalesce(sum(comissao_centavos) filter(where status='pago'),0),
 'divergencias',count(*) filter(where motivo_conciliacao is not null),
 'total',count(*)) from mp_marketplace.pagamentos where p_formando is null or formando_id=p_formando
$$;
create function public.mp_marketplace_meu_resumo() returns jsonb
language plpgsql security definer set search_path='' as $$
declare v uuid;begin v:=public.pix_direto_meu_formando();return mp_marketplace.resumo(v);end $$;
create function public.mp_marketplace_admin_resumo(p_pagina integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 if p_pagina is null or p_pagina not between 0 and 10000 then raise exception 'FILTRO_INVALIDO';end if;
 return jsonb_build_object('resumo',mp_marketplace.resumo(null),'registros',coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from
 (select p.id,f.nome as formando,pr.titulo as presente,p.status,p.valor_centavos,p.comissao_centavos,p.reembolsado_centavos,p.motivo_conciliacao,p.criado_em,p.ultima_conciliacao_em from mp_marketplace.pagamentos p join public.formandos f on f.id=p.formando_id join public.presentes pr on pr.id=p.presente_id order by p.criado_em desc,p.id desc limit 25 offset p_pagina*25) q),'[]'::jsonb));
end $$;
revoke all on function mp_marketplace.resumo(uuid) from public,anon,authenticated;
revoke all on function public.mp_marketplace_claim_renovacao(),public.mp_marketplace_salvar_renovacao(uuid,uuid,text,text,timestamptz,boolean),public.mp_marketplace_falha_renovacao(uuid,uuid) from public,anon,authenticated;
grant execute on function public.mp_marketplace_claim_renovacao(),public.mp_marketplace_salvar_renovacao(uuid,uuid,text,text,timestamptz,boolean),public.mp_marketplace_falha_renovacao(uuid,uuid) to service_role;
revoke all on function public.mp_marketplace_meu_resumo(),public.mp_marketplace_admin_resumo(integer) from public,anon,authenticated;
grant execute on function public.mp_marketplace_meu_resumo(),public.mp_marketplace_admin_resumo(integer) to authenticated;
-- Permissões OAuth somente; banco continua com onboarding_ativo/documentos_vigentes=false até publicação.
grant execute on function public.mp_marketplace_aceitar(text,text,boolean),public.mp_marketplace_iniciar_conta(text,text) to authenticated;
grant execute on function public.mp_marketplace_consumir_conta(text),public.mp_marketplace_finalizar_conta(text,text,text,text,timestamptz,boolean) to service_role;
commit;
