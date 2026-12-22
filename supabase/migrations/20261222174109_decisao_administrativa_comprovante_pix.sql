create function public.decidir_comprovante_pix(p_comprovante uuid,p_aprovar boolean,p_referencia text,p_motivo text) returns boolean language plpgsql security definer set search_path='' as $$
declare c celevari_private.pix_comprovantes%rowtype; d public.contribuicoes_pix_direto%rowtype; v_ref text:=nullif(btrim(p_referencia),''); v_motivo text:=nullif(btrim(p_motivo),'');
begin
if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
if p_aprovar is null or length(coalesce(v_motivo,''))>500 then raise exception 'PIX_DADOS_INVALIDOS'; end if;
select * into c from celevari_private.pix_comprovantes where id=p_comprovante;
if not found then raise exception 'PIX_INDISPONIVEL'; end if;
perform 1 from public.formandos where id=(select formando_id from public.contribuicoes_pix_direto where id=c.contribuicao_id) for update;
select * into d from public.contribuicoes_pix_direto where id=c.contribuicao_id for update;
select * into c from celevari_private.pix_comprovantes where id=p_comprovante for update;
if c.decisao<>'pendente' or d.status<>'aguardando_pagamento' or exists(select 1 from public.pix_direto_revisoes where contribuicao_id=d.id) then raise exception 'PIX_INDISPONIVEL'; end if;
if not exists(select 1 from storage.objects where bucket_id='pix-comprovantes' and name=c.arquivo) then raise exception 'COMPROVANTE_INDISPONIVEL'; end if;
if p_aprovar then
if v_ref is null or (d.ambiente='producao' and v_ref !~ '^E[A-Za-z0-9]{31}$') or (d.ambiente='teste' and v_ref !~ '^TESTE-[A-Za-z0-9]{8,40}$') then raise exception 'PIX_REFERENCIA_INVALIDA'; end if;
update public.contribuicoes_pix_direto set status='recebido_informado',confirmado_em=now(),confirmado_por=auth.uid(),referencia_bancaria=v_ref where id=d.id;
elsif v_motivo is null then raise exception 'MOTIVO_OBRIGATORIO'; end if;
update celevari_private.pix_comprovantes set decisao=case when p_aprovar then 'aprovado' else 'rejeitado' end,decidido_em=now(),decidido_por=auth.uid(),motivo=v_motivo where id=c.id;
return true;
end; $$;
revoke all on function public.decidir_comprovante_pix(uuid,boolean,text,text) from public,anon,authenticated;
grant execute on function public.decidir_comprovante_pix(uuid,boolean,text,text) to authenticated;
