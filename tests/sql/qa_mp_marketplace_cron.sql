-- Ativar exclusivamente na homologação após o deploy do processador.
begin;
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
 select round(p_valor*percentual_comissao/100)::integer into v_fee from mp_marketplace.config where id and percentual_comissao between 3 and 7;
 if v_fee is null or v_fee<1 then return; end if;
 insert into mp_marketplace.pagamentos(id,presente_id,formando_id,vendedor_id,segredo_id,token_hash,valor_centavos,comissao_centavos,nome)
 values(p_id,p_presente,p.formando_id,c.vendedor_id,c.segredo_id,p_hash,p_valor,v_fee,trim(p_nome));
 return query select c.vendedor_id,(s.decrypted_secret::jsonb)->>'access_token',v_fee from vault.decrypted_secrets s where s.id=c.segredo_id;
end $$;


revoke execute on function public.mp_marketplace_atualizar_status(uuid,text,text) from service_role;
select cron.schedule('mp-marketplace-conciliar-homologacao','* * * * *',$$select mp_marketplace.disparar_conciliacao()$$);
commit;
