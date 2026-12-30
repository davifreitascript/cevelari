-- Preparação da segunda tentativa. Sem ativação automática nem envio ao provedor.
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
-- Esta migração é específica do projeto de produção com um piloto registrado.
do $$begin
 if (select count(*) from mp_marketplace.pagamentos where piloto)<>1 then
  raise exception 'PILOTO_ORIGINAL_NAO_IDENTIFICADO';
 end if;
end$$;
alter table mp_marketplace.config add column piloto_segunda_ativo boolean not null default false;
alter table mp_marketplace.pagamentos add column piloto_ordem smallint;
update mp_marketplace.pagamentos set piloto_ordem=1 where piloto;
alter table mp_marketplace.pagamentos add constraint mp_piloto_ordem_valida check
 ((piloto and piloto_ordem is not null and piloto_ordem in (1,2)) or (not piloto and piloto_ordem is null));
create unique index mp_marketplace_piloto_ordem_unica on mp_marketplace.pagamentos(piloto_ordem) where piloto;
drop index mp_marketplace.mp_marketplace_piloto_unico;

-- Ausência de resultado não é prova de inexistência. A tentativa original não é apagada,
-- cancelada ou reclassificada; apenas fica elegível para uma segunda reserva manual.
create function mp_marketplace.piloto_anterior_sem_confirmacao(p mp_marketplace.pagamentos) returns boolean
language sql stable set search_path='' as $$
 select coalesce((p).piloto and (p).piloto_ordem=1 and (p).status='em_processamento'
 and (p).pagamento_id is null and (p).qr_code is null and (p).expira_em is null
 and (p).falhas_conciliacao>=9 and (p).motivo_conciliacao='nao_localizado'
 and (p).criado_em<=now()-interval '1 hour',false)
$$;
revoke all on function mp_marketplace.piloto_anterior_sem_confirmacao(mp_marketplace.pagamentos) from public,anon,authenticated;

create or replace function public.mp_marketplace_piloto_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare cfg mp_marketplace.config%rowtype; alvo jsonb; tentativa jsonb; anterior jsonb; segunda boolean:=false;
begin
 if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 select * into cfg from mp_marketplace.config where id;
 select jsonb_build_object('formando_id',c.formando_id,'nome',f.nome) into alvo
 from mp_marketplace.conexoes c join public.formandos f on f.id=c.formando_id
 where c.ativo and c.pix_disponivel and not c.reautorizacao_necessaria and c.expira_em>now()+interval '15 minutes' and f.arquivado_em is null
 and (select count(*) from mp_marketplace.conexoes where ativo)=1
 and exists(select 1 from mp_marketplace.aceites_formandos a where a.formando_id=c.formando_id and a.termos_versao='1.6' and a.privacidade_versao='1.6');
 select jsonb_build_object('id',p.id,'ordem',p.piloto_ordem,'status',p.status,'pagamento_id',p.pagamento_id,'valor_centavos',p.valor_centavos,'comissao_centavos',p.comissao_centavos,'qr_code',case when p.status='aguardando_pagamento' and p.expira_em>now() and (p.piloto_ordem=1 or not exists(select 1 from mp_marketplace.pagamentos a where a.piloto_ordem=1 and not mp_marketplace.piloto_anterior_sem_confirmacao(a))) then p.qr_code else null end,'expira_em',p.expira_em,'ultima_conciliacao_em',p.ultima_conciliacao_em,'motivo_conciliacao',p.motivo_conciliacao) into tentativa from mp_marketplace.pagamentos p where p.piloto order by p.piloto_ordem desc limit 1;
 select jsonb_build_object('id',p.id,'status',p.status,'falhas',p.falhas_conciliacao,'motivo',p.motivo_conciliacao) into anterior from mp_marketplace.pagamentos p where p.piloto_ordem=1;
 segunda:=coalesce(cfg.piloto_segunda_ativo and cfg.piloto_ativo and cfg.onboarding_ativo and cfg.documentos_vigentes and not cfg.checkout_ativo and alvo is not null and cfg.percentual_comissao=5 and exists(select 1 from mp_marketplace.pagamentos p where mp_marketplace.piloto_anterior_sem_confirmacao(p) and p.formando_id=(alvo->>'formando_id')::uuid and (p.lease_expira_em is null or p.lease_expira_em<=now())) and not exists(select 1 from mp_marketplace.pagamentos p where p.piloto_ordem=2),false);
 return jsonb_build_object('habilitado',coalesce(cfg.piloto_ativo and cfg.onboarding_ativo and cfg.documentos_vigentes and not cfg.checkout_ativo,false),'alvo',alvo,'tentativa',tentativa,'anterior',anterior,'segunda_disponivel',segunda,'valor_centavos',500,'percentual_comissao',cfg.percentual_comissao,'comissao_centavos',round(500*cfg.percentual_comissao/100)::integer);
end $$;

create function public.mp_marketplace_reservar_segundo_piloto(p_admin uuid,p_formando uuid,p_taxa numeric,p_nome text,p_aceite boolean,p_anterior uuid,p_vendedor text)
returns table(id uuid,vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare cfg mp_marketplace.config%rowtype;c mp_marketplace.conexoes%rowtype;v_id uuid:=gen_random_uuid();v_presente uuid;v_fee integer; a mp_marketplace.pagamentos%rowtype;
begin
 if p_admin is null or p_anterior is null or p_vendedor is null or not exists(select 1 from public.administradores where user_id=p_admin) or p_aceite is distinct from true or p_nome is null or length(trim(p_nome)) not between 1 and 120 then return;end if;
 select * into cfg from mp_marketplace.config where mp_marketplace.config.id for update;
 if not found or not cfg.piloto_ativo or not cfg.piloto_segunda_ativo or not cfg.onboarding_ativo or not cfg.documentos_vigentes or cfg.checkout_ativo or p_taxa is distinct from cfg.percentual_comissao or cfg.percentual_comissao<>5 or exists(select 1 from mp_marketplace.pagamentos p where p.piloto_ordem=2) then return;end if;
 select * into a from mp_marketplace.pagamentos p where p.id=p_anterior and p.piloto_ordem=1 for update;
 if not found or not mp_marketplace.piloto_anterior_sem_confirmacao(a) or a.formando_id<>p_formando or a.vendedor_id<>p_vendedor or (a.lease_expira_em is not null and a.lease_expira_em>clock_timestamp()) then return;end if;
 select mc.* into c from mp_marketplace.conexoes mc join public.formandos f on f.id=mc.formando_id
 where mc.formando_id=p_formando and mc.ativo and mc.pix_disponivel and not mc.reautorizacao_necessaria and mc.renovacao_lease is null and mc.expira_em>now()+interval '15 minutes' and f.arquivado_em is null and (select count(*) from mp_marketplace.conexoes where ativo)=1 for share of mc;
 if not found or c.vendedor_id<>a.vendedor_id or not exists(select 1 from mp_marketplace.aceites_formandos ac where ac.formando_id=p_formando and ac.termos_versao='1.6' and ac.privacidade_versao='1.6') then return;end if;
 v_fee:=round(500*cfg.percentual_comissao/100)::integer;
 insert into public.presentes(formando_id,titulo,descricao,ativo,valor_meta) values(p_formando,'Validação técnica Mercado Pago 2 (privada)','Segunda tentativa autorizada; a primeira permanece em conciliação.',false,5) returning presentes.id into v_presente;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome,piloto,piloto_admin,piloto_ordem)
 values(v_id,v_presente,p_formando,c.vendedor_id,c.segredo_id,encode(extensions.digest(extensions.gen_random_bytes(32),'sha256'),'hex'),500,v_fee,trim(p_nome),true,p_admin,2);
 insert into mp_marketplace.aceites_pagamentos(contribuicao_id,termos_versao,privacidade_versao,percentual_comissao,maior_de_idade_declarado) values(v_id,'1.6','1.6',cfg.percentual_comissao,true);
 update mp_marketplace.config set piloto_segunda_ativo=false where mp_marketplace.config.id;
 return query select v_id,c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;

-- Verifica novamente o estado antes do único POST autorizado. Não emite cobrança.
create function public.mp_marketplace_segundo_piloto_pode_criar(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from mp_marketplace.pagamentos p
 join mp_marketplace.pagamentos a on a.piloto_ordem=1 and a.formando_id=p.formando_id and a.vendedor_id=p.vendedor_id
 join mp_marketplace.config cfg on cfg.id
 where p.id=p_id and p.piloto_ordem=2 and p.status='em_processamento'
 and p.pagamento_id is null and p.valor_centavos=500 and p.comissao_centavos=25
 and not cfg.checkout_ativo and cfg.piloto_ativo and cfg.onboarding_ativo and cfg.documentos_vigentes
 and not cfg.piloto_segunda_ativo and mp_marketplace.piloto_anterior_sem_confirmacao(a))
$$;
revoke all on function public.mp_marketplace_segundo_piloto_pode_criar(uuid) from public,anon,authenticated;
grant execute on function public.mp_marketplace_segundo_piloto_pode_criar(uuid) to service_role;

revoke all on function public.mp_marketplace_reservar_segundo_piloto(uuid,uuid,numeric,text,boolean,uuid,text) from public,anon,authenticated;
grant execute on function public.mp_marketplace_reservar_segundo_piloto(uuid,uuid,numeric,text,boolean,uuid,text) to service_role;
commit;
