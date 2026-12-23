-- Atualiza exclusivamente as validacoes legais. Preserva ACLs, historico e RLS.
BEGIN;

CREATE OR REPLACE FUNCTION public.pix091_formando_aceitou(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.aceites_legais_formandos a where a.formando_id=p_id and a.termos_versao='1.4' and a.privacidade_versao='1.4' and a.maior_de_idade_declarado)
$function$;

CREATE OR REPLACE FUNCTION public.pix091_validar_aceite(p_termos text, p_privacidade text, p_aceite boolean)
 RETURNS void
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
 if p_termos is distinct from '1.4' or p_privacidade is distinct from '1.4' or p_aceite is distinct from true then
 raise exception 'PIX_ACEITE_LEGAL_OBRIGATORIO' using errcode='22023';
 end if;
end $function$;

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
       OR v_config.documentos_aprovados_em IS NULL OR p_termos IS DISTINCT FROM '1.4'
       OR p_privacidade IS DISTINCT FROM '1.4' OR p_valor_centavos IS NULL OR p_valor_centavos NOT BETWEEN 500 AND 500000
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
  RETURN public.pix_direto_consultar_interno(p_id,p_token_hash);
END $function$;

COMMIT;
