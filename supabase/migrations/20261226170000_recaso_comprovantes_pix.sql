-- Recuperação do comprovante independente da disponibilidade do QR.
-- Não altera registros históricos nem habilita confirmações legadas.
create table celevari_private.pix_comprovante_limites (
  chave text primary key,
  janela timestamptz not null,
  tentativas integer not null check (tentativas between 1 and 121)
);
alter table celevari_private.pix_comprovante_limites enable row level security;
revoke all on celevari_private.pix_comprovante_limites from public,anon,authenticated,service_role;

create function public.reservar_envio_comprovante_pix(p_id uuid,p_token_hash text)
returns text language plpgsql security definer set search_path='' as $$
declare n integer; j timestamptz:=date_trunc('minute',now()); h timestamptz:=date_trunc('hour',now());
begin
  if p_id is null or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then return 'indisponivel'; end if;
  -- Global: limita inclusive tentativas com credenciais inválidas; não confia em IP enviado pelo cliente.
  insert into celevari_private.pix_comprovante_limites as l values('global',j,1)
  on conflict(chave) do update set janela=j,tentativas=case when l.janela=j then least(l.tentativas+1,121) else 1 end
  returning tentativas into n;
  if n>120 then return 'limite'; end if;
  if not exists(select 1 from public.contribuicoes_pix_direto d where d.id=p_id and d.recuperacao_hash=p_token_hash
    and d.status='aguardando_pagamento' and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id)) then
    return 'indisponivel';
  end if;
  if exists(select 1 from celevari_private.pix_comprovantes c where c.contribuicao_id=p_id and c.decisao in ('pendente','aprovado')) then return 'registrado'; end if;
  insert into celevari_private.pix_comprovante_limites as l values(p_id::text,h,1)
  on conflict(chave) do update set janela=h,tentativas=case when l.janela=h then least(l.tentativas+1,9) else 1 end
  returning tentativas into n;
  if n>8 then return 'limite'; end if;
  return 'ok';
end $$;
revoke all on function public.reservar_envio_comprovante_pix(uuid,text) from public,anon,authenticated;
grant execute on function public.reservar_envio_comprovante_pix(uuid,text) to service_role;
select cron.schedule('limpar-contadores-comprovantes-pix','23 * * * *',$job$delete from celevari_private.pix_comprovante_limites where janela < now()-interval '2 hours'$job$);

CREATE OR REPLACE FUNCTION public.pix_direto_consultar_interno(p_id uuid, p_token_hash text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'contribuicao_id',d.id,'ambiente',d.ambiente,'status',public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),
    'comprovante_status',coalesce(c.decisao,'nenhum'),
    'pix_expira_em',d.criado_em+interval '48 hours','valor_centavos',d.valor_centavos,
    'txid',d.txid,'formando_nome',d.formando_nome,'presente_titulo',d.presente_titulo,
    'titular',d.titular_snapshot,'cidade',d.cidade_snapshot,
    'chave',CASE WHEN public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento' AND c.decisao IS NULL AND cfg.modo=d.ambiente
      AND f.publicado AND p.ativo AND a.ativo AND a.chave_id=d.chave_id
      AND a.chave_atualizada_em=d.chave_atualizada_em
      AND public.pix_direto_chave_autorizada(d.formando_id)=d.chave_id
      THEN d.chave_snapshot ELSE NULL END)
  FROM public.contribuicoes_pix_direto d
  JOIN public.formandos f ON f.id=d.formando_id
  JOIN public.presentes p ON p.id=d.presente_id
  CROSS JOIN public.config_pix_direto cfg
  LEFT JOIN public.adesoes_pix_direto a ON a.formando_id=d.formando_id
  LEFT JOIN LATERAL (
    SELECT cp.decisao FROM celevari_private.pix_comprovantes cp WHERE cp.contribuicao_id=d.id
    ORDER BY (cp.decisao in ('pendente','aprovado')) DESC,cp.criado_em DESC,cp.id DESC LIMIT 1
  ) c ON true
  WHERE cfg.id AND d.id=p_id AND d.recuperacao_hash=p_token_hash
$function$
;
revoke execute on function public.pix_direto_consultar_interno(uuid,text) from public,anon,authenticated;
grant execute on function public.pix_direto_consultar_interno(uuid,text) to service_role;


create or replace function public.registrar_comprovante_pix(p_id uuid,p_hash_token text,p_arquivo text,p_sha256 text,p_mime text,p_tamanho integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_decisao text; v_ext text;
begin
  perform 1 from public.contribuicoes_pix_direto d where d.id=p_id and d.recuperacao_hash=p_hash_token and d.status='aguardando_pagamento'
    and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id) for update;
  if not found or exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=p_id) then raise exception 'PIX_INDISPONIVEL'; end if;
  v_ext:=case p_mime when 'application/pdf' then 'pdf' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' end;
  if v_ext is null or p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$' or p_tamanho is null or p_tamanho not between 1 and 5242880
    or p_arquivo is null or (p_arquivo <> (p_id::text||'/'||p_sha256||'.'||v_ext) and
      p_arquivo !~ ('^'||p_id::text||'/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}[.]'||v_ext||'$')) then raise exception 'PIX_DADOS_INVALIDOS'; end if;
  if not exists(select 1 from storage.objects where bucket_id='pix-comprovantes' and name=p_arquivo) then raise exception 'COMPROVANTE_INDISPONIVEL'; end if;
  select id,decisao into v_id,v_decisao from celevari_private.pix_comprovantes where contribuicao_id=p_id and sha256=p_sha256;
  if found and v_decisao='pendente' then return v_id; end if;
  insert into celevari_private.pix_comprovantes(contribuicao_id,arquivo,sha256,mime,tamanho)
  values(p_id,p_arquivo,p_sha256,p_mime,p_tamanho) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.registrar_comprovante_pix(uuid,text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.registrar_comprovante_pix(uuid,text,text,text,text,integer) to service_role;

CREATE OR REPLACE FUNCTION public.listar_comprovantes_pix_admin(p_pagina integer DEFAULT 0, p_decisao text DEFAULT 'pendente'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if auth.uid() is null or public.is_admin_mfa() is distinct from true then raise exception 'ACESSO_NEGADO' using errcode='42501'; end if;
if p_pagina is null or p_pagina not between 0 and 10000 or p_decisao is null or p_decisao not in ('pendente','aprovado','rejeitado','todos') then raise exception 'FILTRO_INVALIDO'; end if;
return coalesce((select jsonb_agg(to_jsonb(q) order by q.criado_em desc,q.id desc) from (select c.id,c.contribuicao_id,c.arquivo,c.mime,c.criado_em,c.decisao,c.decidido_em,c.decidido_por,c.motivo,d.formando_nome,d.nome_contribuinte,d.presente_titulo,d.valor_centavos,d.ambiente,d.txid,d.titular_snapshot as titular,case when char_length(d.chave_snapshot)>4 then '•••• '||right(d.chave_snapshot,4) else '••••' end as chave_mascarada,d.status,d.referencia_bancaria,exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id) as cancelado from celevari_private.pix_comprovantes c join public.contribuicoes_pix_direto d on d.id=c.contribuicao_id where p_decisao='todos' or c.decisao=p_decisao order by c.criado_em desc,c.id desc limit 25 offset p_pagina*25) q),'[]'::jsonb);
end; $function$
;
revoke all on function public.listar_comprovantes_pix_admin(integer,text) from public,anon,authenticated;
grant execute on function public.listar_comprovantes_pix_admin(integer,text) to authenticated;

create function public.notificacoes_pix_formando_confirmados() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_id uuid;
begin
  v_id:=public.pix_direto_meu_formando();
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.confirmado_em desc,q.id desc) from (
    select d.id,d.confirmado_em,d.valor_centavos from public.contribuicoes_pix_direto d
    join celevari_private.pix_comprovantes c on c.contribuicao_id=d.id and c.decisao='aprovado'
    where d.formando_id=v_id and d.ambiente='producao' and d.status='recebido_informado'
      and not exists(select 1 from public.pix_direto_revisoes r where r.contribuicao_id=d.id)
    order by d.confirmado_em desc,d.id desc limit 50
  ) q),'[]'::jsonb);
end $$;
revoke all on function public.notificacoes_pix_formando_confirmados() from public,anon,authenticated;
grant execute on function public.notificacoes_pix_formando_confirmados() to authenticated;

-- As permissões legadas continuam bloqueadas.
revoke execute on function public.confirmar_pix_direto_assistido(uuid,boolean),public.confirmar_recebimento_pix_direto(uuid,text,bigint,text,boolean) from public,anon,authenticated,service_role;
