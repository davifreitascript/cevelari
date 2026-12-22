CREATE OR REPLACE FUNCTION public.cancelar_registro_pix_direto_admin(p_id uuid, p_motivo text, p_declaracao boolean, p_status_esperado text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid; v_status text;
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2' OR public.is_admin_mfa() IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
 END IF;
 IF p_declaracao IS DISTINCT FROM true OR p_motivo IS NULL OR char_length(btrim(p_motivo)) NOT BETWEEN 10 AND 500 THEN
  RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023';
 END IF;
 SELECT formando_id INTO v_id FROM public.contribuicoes_pix_direto WHERE id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
 -- Mesma ordem de bloqueio da confirmação: impede corrida com o formando.
 PERFORM 1 FROM public.formandos WHERE id=v_id FOR UPDATE;
 SELECT public.pix_direto_status_exibicao(d.id,d.status,d.criado_em) INTO v_status
 FROM public.contribuicoes_pix_direto d WHERE d.id=p_id FOR UPDATE;
 IF v_status='cancelado' THEN RETURN true; END IF;
 IF v_status IS DISTINCT FROM p_status_esperado THEN RAISE EXCEPTION 'PIX_STATUS_ALTERADO' USING ERRCODE='22023'; END IF;
 INSERT INTO public.pix_direto_revisoes(contribuicao_id,cancelado_por,motivo)
 VALUES(p_id,auth.uid(),btrim(p_motivo)) ON CONFLICT(contribuicao_id) DO NOTHING;
 RETURN true;
END $function$
;
CREATE OR REPLACE FUNCTION public.gerenciar_minhas_chaves_pix(p_acao text, p_id uuid DEFAULT NULL::uuid, p_tipo text DEFAULT NULL::text, p_chave text DEFAULT NULL::text, p_nome_titular text DEFAULT NULL::text, p_cidade_titular text DEFAULT NULL::text, p_confirmacao boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_formando uuid;
  v_id uuid;
  v_alvo public.formandos_chaves_pix%ROWTYPE;
  v_total integer;
  v_ativos integer;
  v_principal boolean;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' THEN
    RAISE EXCEPTION 'PIX_MFA_OBRIGATORIO' USING ERRCODE = '42501';
  END IF;
  -- Todas as alterações do mesmo formando são serializadas.
  SELECT f.id INTO STRICT v_formando
  FROM public.formandos f WHERE f.id = public.pix_direto_meu_formando() AND f.arquivado_em IS NULL FOR UPDATE;
  IF p_acao IS NULL OR p_acao NOT IN ('adicionar','editar','principal','excluir') THEN
    RAISE EXCEPTION 'PIX_ACAO_INVALIDA' USING ERRCODE = '22023';
  END IF;

  IF p_acao <> 'adicionar' THEN
    SELECT c.* INTO v_alvo FROM public.formandos_chaves_pix c
    WHERE c.id = p_id AND c.formando_id = v_formando FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'PIX_CHAVE_INDISPONIVEL' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF p_acao IN ('adicionar','editar') THEN
    IF p_confirmacao IS DISTINCT FROM true
       OR NOT public.validar_chave_pix_gestao(p_tipo,p_chave)
       OR p_nome_titular IS NULL OR p_cidade_titular IS NULL
       OR p_nome_titular !~ '^[A-Z0-9 .''-]{1,25}$'
       OR p_cidade_titular !~ '^[A-Z0-9 .''-]{1,15}$'
       OR p_nome_titular !~ '[A-Z0-9]' OR p_cidade_titular !~ '[A-Z0-9]'
       OR p_nome_titular <> btrim(p_nome_titular)
       OR p_cidade_titular <> btrim(p_cidade_titular) THEN
      RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT count(*),count(*) FILTER (WHERE c.ativo),coalesce(bool_or(c.principal AND c.ativo),false)
  INTO v_total,v_ativos,v_principal
  FROM public.formandos_chaves_pix c WHERE c.formando_id = v_formando;

  CASE p_acao
    WHEN 'adicionar' THEN
      IF p_id IS NOT NULL THEN RAISE EXCEPTION 'PIX_ACAO_INVALIDA' USING ERRCODE = '22023'; END IF;
      IF v_total >= 5 THEN RAISE EXCEPTION 'PIX_LIMITE_ATINGIDO' USING ERRCODE = '22023'; END IF;
      INSERT INTO public.formandos_chaves_pix (formando_id,tipo,chave,nome_titular,cidade_titular,principal,ativo)
      VALUES (v_formando,p_tipo,p_chave,p_nome_titular,p_cidade_titular,NOT v_principal,true)
      RETURNING id INTO v_id;
    WHEN 'editar' THEN
      IF NOT v_alvo.ativo THEN RAISE EXCEPTION 'PIX_CHAVE_INDISPONIVEL' USING ERRCODE = '22023'; END IF;
      UPDATE public.formandos_chaves_pix SET tipo=p_tipo,chave=p_chave,
        nome_titular=p_nome_titular,cidade_titular=p_cidade_titular
      WHERE id=v_alvo.id AND formando_id=v_formando RETURNING id INTO v_id;
    WHEN 'principal' THEN
      IF NOT v_alvo.ativo THEN RAISE EXCEPTION 'PIX_CHAVE_INDISPONIVEL' USING ERRCODE = '22023'; END IF;
      IF NOT v_alvo.principal THEN
        UPDATE public.formandos_chaves_pix SET principal=false
        WHERE formando_id=v_formando AND principal=true;
        UPDATE public.formandos_chaves_pix SET principal=true
        WHERE id=v_alvo.id AND formando_id=v_formando AND ativo=true;
      END IF;
      v_id := v_alvo.id;
    WHEN 'excluir' THEN
      IF v_alvo.ativo AND v_ativos <= 1 THEN
        RAISE EXCEPTION 'PIX_ULTIMA_CHAVE' USING ERRCODE = '22023';
      END IF;
      IF v_alvo.principal THEN
        RAISE EXCEPTION 'PIX_TROQUE_PRINCIPAL' USING ERRCODE = '22023';
      END IF;
      DELETE FROM public.formandos_chaves_pix WHERE id=v_alvo.id AND formando_id=v_formando RETURNING id INTO v_id;
  END CASE;
  RETURN v_id;
EXCEPTION
  WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE = '42501';
  WHEN unique_violation THEN
    RAISE EXCEPTION 'PIX_CHAVE_DUPLICADA' USING ERRCODE = '23505';
  WHEN check_violation THEN
    RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE = '22023';
END;
$function$
;
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.administradores
        WHERE user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND (s.not_after IS NULL OR s.not_after > now()))
    );
$function$
;
CREATE OR REPLACE FUNCTION public.is_admin_mfa()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        public.is_admin() AND EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND s.aal::text = 'aal2' AND (s.not_after IS NULL OR s.not_after > now()))
        AND COALESCE(
            (SELECT auth.jwt() ->> 'aal') = 'aal2',
            false
        );
$function$
;
CREATE OR REPLACE FUNCTION public.listar_minhas_chaves_pix()
 RETURNS TABLE(id uuid, tipo text, chave_mascarada text, nome_titular text, cidade_titular text, principal boolean, ativo boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_formando uuid;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' THEN
    RAISE EXCEPTION 'PIX_MFA_OBRIGATORIO' USING ERRCODE = '42501';
  END IF;
  SELECT f.id INTO STRICT v_formando FROM public.formandos f WHERE f.id = public.pix_direto_meu_formando() AND f.arquivado_em IS NULL;

  RETURN QUERY
  SELECT c.id,c.tipo,
    CASE WHEN char_length(c.chave) <= 4 THEN '••••' ELSE '•••• ' || right(c.chave,4) END,
    c.nome_titular,c.cidade_titular,c.principal,c.ativo
  FROM public.formandos_chaves_pix c
  WHERE c.formando_id = v_formando
  ORDER BY c.principal DESC,c.ativo DESC,c.created_at,c.id;
EXCEPTION
  WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE = '42501';
END;
$function$
;
CREATE OR REPLACE FUNCTION public.listar_revisoes_pix_direto_admin(p_pagina integer DEFAULT 0)
 RETURNS TABLE(id uuid, formando_nome text, presente_titulo text, valor_centavos bigint, ambiente text, txid text, status text, criado_em timestamp with time zone, confirmado_em timestamp with time zone, cancelado_em timestamp with time zone, motivo text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2' OR public.is_admin_mfa() IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
 END IF;
 IF p_pagina IS NULL OR p_pagina NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT d.id,d.formando_nome,d.presente_titulo,d.valor_centavos,d.ambiente,d.txid,
 public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),d.criado_em,d.confirmado_em,r.cancelado_em,r.motivo
 FROM public.contribuicoes_pix_direto d LEFT JOIN public.pix_direto_revisoes r ON r.contribuicao_id=d.id
 ORDER BY d.criado_em DESC,d.id DESC LIMIT 30 OFFSET p_pagina*30;
END $function$
;
CREATE OR REPLACE FUNCTION public.resumo_pix_direto_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR public.is_admin_mfa() IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
 END IF;
 RETURN (SELECT jsonb_build_object(
 'recebido_centavos',coalesce(sum(valor_centavos) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='recebido_informado'),0)::text,
 'pendente_centavos',coalesce(sum(valor_centavos) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento'),0)::text,
 'recebidos',count(*) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='recebido_informado'),
 'pendentes',count(*) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento'),
 'habilitados',(SELECT count(*) FROM public.formandos f WHERE f.publicado AND public.pix_direto_chave_autorizada(f.id) IS NOT NULL AND EXISTS (SELECT 1 FROM public.config_pix_direto c WHERE c.id AND c.modo='producao')))
 FROM public.contribuicoes_pix_direto d WHERE ambiente='producao');
END; $function$
;
CREATE OR REPLACE FUNCTION public.status_mercadopago()
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.mercadopago_conexoes AS mc
    INNER JOIN public.formandos AS f
      ON f.id = mc.formando_id
    WHERE f.id = public.meu_formando_id()
      AND mc.ativo = true
  );
$function$
;
