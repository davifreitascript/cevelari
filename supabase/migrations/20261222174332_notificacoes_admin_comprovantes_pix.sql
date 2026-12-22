create function public.notificacoes_comprovantes_pix_admin() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
return coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from (select c.id,c.criado_em from celevari_private.pix_comprovantes c join public.contribuicoes_pix_direto d on d.id=c.contribuicao_id where c.decisao='pendente' and d.status='aguardando_pagamento' and d.ambiente='producao' and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id) order by c.criado_em desc,c.id desc limit 50) q),'[]'::jsonb);
end; $$;
revoke all on function public.notificacoes_comprovantes_pix_admin() from public,anon,authenticated;
grant execute on function public.notificacoes_comprovantes_pix_admin() to authenticated;
