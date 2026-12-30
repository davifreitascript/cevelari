-- Piloto único de produção, separado do checkout público. Valor fixo de R$ 5.
begin;
alter table mp_marketplace.config add column piloto_ativo boolean not null default false;
alter table mp_marketplace.pagamentos add column piloto boolean not null default false,add column piloto_admin uuid;
create unique index mp_marketplace_piloto_unico on mp_marketplace.pagamentos(piloto) where piloto;
create function mp_marketplace.proteger_presente_piloto() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.ativo and exists(select 1 from mp_marketplace.pagamentos p where p.presente_id=old.id and p.piloto) then raise exception 'PRESENTE_DE_VALIDACAO_PRIVADO' using errcode='42501';end if;
 return new;
end $$;
revoke all on function mp_marketplace.proteger_presente_piloto() from public,anon,authenticated;
create trigger mp_marketplace_presente_piloto_privado before update of ativo on public.presentes for each row execute function mp_marketplace.proteger_presente_piloto();

create function public.mp_marketplace_piloto_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare cfg mp_marketplace.config%rowtype; alvo jsonb; tentativa jsonb;
begin
 if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501';end if;
 select * into cfg from mp_marketplace.config where id;
 select jsonb_build_object('formando_id',c.formando_id,'nome',f.nome) into alvo
 from mp_marketplace.conexoes c join public.formandos f on f.id=c.formando_id
 where c.ativo and c.pix_disponivel and not c.reautorizacao_necessaria and c.expira_em>now()+interval '15 minutes' and f.arquivado_em is null
 and (select count(*) from mp_marketplace.conexoes where ativo)=1
 and exists(select 1 from mp_marketplace.aceites_formandos a where a.formando_id=c.formando_id and a.termos_versao='1.6' and a.privacidade_versao='1.6');
 select jsonb_build_object('id',p.id,'status',p.status,'pagamento_id',p.pagamento_id,'valor_centavos',p.valor_centavos,'comissao_centavos',p.comissao_centavos,'qr_code',case when p.status='aguardando_pagamento' and p.expira_em>now() then p.qr_code else null end,'expira_em',p.expira_em,'ultima_conciliacao_em',p.ultima_conciliacao_em,'motivo_conciliacao',p.motivo_conciliacao) into tentativa from mp_marketplace.pagamentos p where p.piloto;
 return jsonb_build_object('habilitado',coalesce(cfg.piloto_ativo and cfg.onboarding_ativo and cfg.documentos_vigentes and not cfg.checkout_ativo,false),'alvo',alvo,'tentativa',tentativa,'valor_centavos',500,'percentual_comissao',cfg.percentual_comissao,'comissao_centavos',round(500*cfg.percentual_comissao/100)::integer);
end $$;

create function public.mp_marketplace_reservar_piloto(p_admin uuid,p_formando uuid,p_taxa numeric,p_nome text,p_aceite boolean)
returns table(id uuid,vendedor_id text,access_token text,comissao_centavos integer)
language plpgsql security definer set search_path='' as $$
declare cfg mp_marketplace.config%rowtype;c mp_marketplace.conexoes%rowtype;v_id uuid:=gen_random_uuid();v_presente uuid;v_fee integer;
begin
 if p_admin is null or not exists(select 1 from public.administradores where user_id=p_admin) or p_aceite is distinct from true or p_nome is null or length(trim(p_nome)) not between 1 and 120 then return;end if;
 select * into cfg from mp_marketplace.config where mp_marketplace.config.id for update;
 if not found or not cfg.piloto_ativo or not cfg.onboarding_ativo or not cfg.documentos_vigentes or cfg.checkout_ativo or p_taxa is distinct from cfg.percentual_comissao or exists(select 1 from mp_marketplace.pagamentos p where p.piloto) then return;end if;
 select mc.* into c from mp_marketplace.conexoes mc join public.formandos f on f.id=mc.formando_id
 where mc.formando_id=p_formando and mc.ativo and mc.pix_disponivel and not mc.reautorizacao_necessaria and mc.renovacao_lease is null and mc.expira_em>now()+interval '15 minutes' and f.arquivado_em is null and (select count(*) from mp_marketplace.conexoes where ativo)=1 for share of mc;
 if not found or not exists(select 1 from mp_marketplace.aceites_formandos a where a.formando_id=p_formando and a.termos_versao='1.6' and a.privacidade_versao='1.6') then return;end if;
 v_fee:=round(500*cfg.percentual_comissao/100)::integer;
 insert into public.presentes(formando_id,titulo,descricao,ativo,valor_meta) values(p_formando,'Validação técnica Mercado Pago (privada)','Registro de conciliação do piloto; não é uma meta pública.',false,5) returning presentes.id into v_presente;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome,piloto,piloto_admin)
 values(v_id,v_presente,p_formando,c.vendedor_id,c.segredo_id,encode(extensions.digest(extensions.gen_random_bytes(32),'sha256'),'hex'),500,v_fee,trim(p_nome),true,p_admin);
 insert into mp_marketplace.aceites_pagamentos(contribuicao_id,termos_versao,privacidade_versao,percentual_comissao,maior_de_idade_declarado) values(v_id,'1.6','1.6',cfg.percentual_comissao,true);
 return query select v_id,c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;

create function public.mp_marketplace_registrar_piloto(p_id uuid,p_payment text,p_qr text,p_expira timestamptz) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_payment is null or p_payment !~ '^[1-9][0-9]{0,14}$' or p_qr is null or length(p_qr) not between 1 and 2048 or p_expira is null or p_expira<=clock_timestamp() then return false;end if;
 update mp_marketplace.pagamentos set pagamento_id=p_payment,qr_code=p_qr,expira_em=p_expira,status='aguardando_pagamento'
 where id=p_id and piloto and status='em_processamento' and pagamento_id is null;
 return found;
end $$;
revoke all on function public.mp_marketplace_piloto_status() from public,anon,authenticated;
grant execute on function public.mp_marketplace_piloto_status() to authenticated;
revoke all on function public.mp_marketplace_reservar_piloto(uuid,uuid,numeric,text,boolean),public.mp_marketplace_registrar_piloto(uuid,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.mp_marketplace_reservar_piloto(uuid,uuid,numeric,text,boolean),public.mp_marketplace_registrar_piloto(uuid,text,text,timestamptz) to service_role;
commit;
