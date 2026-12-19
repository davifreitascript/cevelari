set local lock_timeout='4s';
lock table public.config_pix_direto in access exclusive mode;
do $$ begin
 if not exists(select from public.config_pix_direto where id and modo='desativado' and not piloto_liberado) then raise exception 'Desative antes de migrar'; end if;
end $$;
alter table public.config_pix_direto drop constraint pix10_modo_restrito, drop constraint pix_piloto_exige_formando,
add column abertura_publica_em timestamptz,
add constraint pix12_publico check(not piloto_liberado and (modo<>'producao' or (abertura_publica_em is not null and documentos_aprovados_em is not null)));
drop index public.pix10_um_registro_real;
alter table public.contribuicoes_pix_direto drop constraint pix10_valor_titular, drop constraint contribuicoes_pix_direto_check,
add constraint pix12_valor check (ambiente <> 'producao' or valor_centavos between 500 and 500000) not valid,
add constraint pix12_confirmacao check ((status='aguardando_pagamento' and confirmado_em is null and confirmado_por is null and referencia_bancaria is null) or (status='recebido_informado' and confirmado_em is not null and confirmado_por is not null));
-- NOT VALID preserva o registro histórico de R$1; novas inserções são verificadas.
CREATE OR REPLACE FUNCTION public.confirmar_recebimento_pix_direto(p_id uuid, p_txid text, p_valor_centavos bigint, p_referencia text, p_declaracao boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid; d public.contribuicoes_pix_direto%ROWTYPE; v_ref text;
BEGIN
  v_id:=public.pix_direto_meu_formando();
  PERFORM 1 FROM public.formandos WHERE id=v_id FOR UPDATE;
  SELECT * INTO d FROM public.contribuicoes_pix_direto WHERE id=p_id AND formando_id=v_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
  v_ref:=nullif(btrim(p_referencia),'');
  IF p_declaracao IS DISTINCT FROM true OR p_txid IS DISTINCT FROM d.txid OR p_valor_centavos IS DISTINCT FROM d.valor_centavos
    OR (v_ref IS NOT NULL AND d.ambiente='producao' AND v_ref !~ '^E[A-Za-z0-9]{31}$')
    OR (v_ref IS NOT NULL AND d.ambiente='teste' AND v_ref !~ '^TESTE-[A-Za-z0-9]{8,40}$') THEN
    RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023';
  END IF;
  IF d.status='recebido_informado' THEN
    IF v_ref IS NULL OR d.referencia_bancaria=v_ref THEN RETURN true; END IF;
    RAISE EXCEPTION 'PIX_JA_CONFIRMADO' USING ERRCODE='22023';
  END IF;
  IF d.status IS DISTINCT FROM 'aguardando_pagamento' THEN RAISE EXCEPTION 'PIX_INDISPONIVEL'; END IF;
  UPDATE public.contribuicoes_pix_direto SET status='recebido_informado',confirmado_em=now(),confirmado_por=auth.uid(),referencia_bancaria=v_ref
  WHERE id=d.id;
  RETURN true;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'PIX_REFERENCIA_DUPLICADA' USING ERRCODE='22023';
END;
$function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_minha_config()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('modo',c.modo,
    'autorizado',public.pix_direto_chave_autorizada(public.pix_direto_meu_formando()) IS NOT NULL)
  FROM public.config_pix_direto c WHERE c.id
$function$
;
CREATE OR REPLACE FUNCTION public.pix091_validar_adesao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.ativo AND NOT public.pix091_formando_aceitou(NEW.formando_id) THEN
    RAISE EXCEPTION 'PIX_ACEITE_LEGAL_OBRIGATORIO' USING ERRCODE='22023';
  END IF;
  IF NEW.ativo AND NEW.ambiente='producao' AND NOT EXISTS (
    SELECT 1 FROM public.config_pix_direto c
    JOIN public.formandos_chaves_pix k ON k.id=NEW.chave_id AND k.formando_id=NEW.formando_id
    WHERE c.id AND c.modo='producao' AND c.abertura_publica_em IS NOT NULL AND c.documentos_aprovados_em IS NOT NULL
      AND NEW.aceite_em>=c.abertura_publica_em AND k.ativo AND k.principal AND k.tipo='aleatoria'
  ) THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_chave_autorizada(p_formando uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT k.id FROM public.adesoes_pix_direto a
  JOIN public.formandos_chaves_pix k ON k.id=a.chave_id AND k.formando_id=a.formando_id
  CROSS JOIN public.config_pix_direto c
  WHERE c.id AND c.modo=a.ambiente AND (c.modo='teste' OR (c.modo='producao' AND c.abertura_publica_em IS NOT NULL
      AND c.documentos_aprovados_em IS NOT NULL AND a.aceite_em>=c.abertura_publica_em AND k.tipo='aleatoria'))
    AND a.formando_id=p_formando AND a.ativo AND k.principal AND k.ativo
    AND a.chave_atualizada_em=k.atualizado_em AND public.pix091_formando_aceitou(p_formando)
$function$
;
CREATE OR REPLACE FUNCTION public.consultar_arrecadacao_pix_direto(p_presente_id uuid)
 RETURNS TABLE(valor_meta numeric, valor_arrecadado numeric, valor_disponivel numeric, percentual_arrecadado numeric, pix_disponivel boolean, ambiente text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.valor_meta,t.total,greatest(p.valor_meta-t.total,0),
    least(round(t.total*100/p.valor_meta,2),100),
    c.modo IN ('teste','producao') AND public.pix_direto_chave_autorizada(f.id) IS NOT NULL
    AND (c.modo<>'producao' OR p.valor_meta-t.total>=5),c.modo
  FROM public.presentes p JOIN public.formandos f ON f.id=p.formando_id
  CROSS JOIN public.config_pix_direto c
  CROSS JOIN LATERAL (SELECT public.pix_direto_total(p.id,CASE WHEN c.modo='teste' THEN 'teste' ELSE 'producao' END) AS total) t
  WHERE p.id=p_presente_id AND p.ativo AND f.publicado AND c.id AND p.valor_meta>0
$function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_criar_com_aceite(p_id uuid, p_presente_id uuid, p_nome text, p_valor_centavos bigint, p_token_hash text, p_ambiente text, p_termos text, p_privacidade text, p_aceite boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_resultado jsonb; v_config public.config_pix_direto%ROWTYPE;
BEGIN
  PERFORM public.pix091_validar_aceite(p_termos,p_privacidade,p_aceite);
  IF p_ambiente IS NULL OR p_ambiente NOT IN ('teste','producao') THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
  IF p_id IS NULL THEN RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pix-direto:'||p_id::text,0));
  IF p_ambiente='producao' THEN
    SELECT * INTO v_config FROM public.config_pix_direto WHERE id FOR SHARE;
    IF NOT FOUND OR v_config.modo<>'producao' OR v_config.abertura_publica_em IS NULL
       OR v_config.documentos_aprovados_em IS NULL OR p_termos IS DISTINCT FROM '1.2'
       OR p_privacidade IS DISTINCT FROM '1.2' OR p_valor_centavos IS NULL OR p_valor_centavos NOT BETWEEN 500 AND 500000
    THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM public.contribuicoes_pix_direto WHERE id=p_id)
    AND NOT EXISTS(SELECT 1 FROM public.aceites_legais_contribuicoes WHERE contribuicao_id=p_id
      AND termos_versao=p_termos AND privacidade_versao=p_privacidade) THEN
    RAISE EXCEPTION 'PIX_TENTATIVA_INDISPONIVEL' USING ERRCODE='22023';
  END IF;
  v_resultado:=public.pix_direto_criar_interno(p_id,p_presente_id,p_nome,p_valor_centavos,p_token_hash,p_ambiente);
  IF v_resultado IS NULL OR v_resultado->>'contribuicao_id' IS DISTINCT FROM p_id::text THEN
    RAISE EXCEPTION 'PIX_TENTATIVA_INDISPONIVEL' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.aceites_legais_contribuicoes(contribuicao_id,termos_versao,privacidade_versao,maior_de_idade_declarado)
  VALUES(p_id,p_termos,p_privacidade,true) ON CONFLICT DO NOTHING;
  RETURN v_resultado;
END $function$
;
