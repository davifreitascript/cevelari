create function public.listar_comprovantes_pix_admin(p_pagina integer default 0,p_decisao text default 'pendente') returns jsonb language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
if p_pagina is null or p_pagina not between 0 and 10000 or p_decisao is null or p_decisao not in ('pendente','aprovado','rejeitado','todos') then raise exception 'FILTRO_INVALIDO'; end if;
return coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from (select c.id,c.contribuicao_id,c.arquivo,c.mime,c.criado_em,c.decisao,c.decidido_em,c.decidido_por,c.motivo,d.formando_nome,d.nome_contribuinte,d.presente_titulo,d.valor_centavos,d.ambiente,d.txid,d.status,d.referencia_bancaria,exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id) as cancelado from celevari_private.pix_comprovantes c join public.contribuicoes_pix_direto d on d.id=c.contribuicao_id where p_decisao='todos' or c.decisao=p_decisao order by c.criado_em desc,c.id desc limit 25 offset p_pagina*25) q),'[]'::jsonb);
end; $$;
revoke all on function public.listar_comprovantes_pix_admin(integer,text) from public,anon,authenticated;
grant execute on function public.listar_comprovantes_pix_admin(integer,text) to authenticated;
