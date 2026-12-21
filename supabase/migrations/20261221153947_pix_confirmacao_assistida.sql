-- Confirmação assistida: não alterar contribuições históricas nem o modo Pix.
SET LOCAL lock_timeout='5s';
CREATE TABLE public.pix_direto_revisoes (
  contribuicao_id uuid PRIMARY KEY REFERENCES public.contribuicoes_pix_direto(id) ON DELETE RESTRICT,
  cancelado_em timestamptz NOT NULL DEFAULT now(),
  cancelado_por uuid NOT NULL,
  motivo text NOT NULL CHECK (char_length(btrim(motivo)) BETWEEN 10 AND 500)
);
ALTER TABLE public.pix_direto_revisoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pix_direto_revisoes FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.pix_direto_status_exibicao(p_id uuid,p_status text,p_criado_em timestamptz)
RETURNS text LANGUAGE sql STABLE SET search_path TO '' AS $$
 SELECT CASE WHEN EXISTS (SELECT 1 FROM public.pix_direto_revisoes WHERE contribuicao_id=p_id) THEN 'cancelado'
 WHEN p_status='aguardando_pagamento' AND p_criado_em+interval '48 hours'<=now() THEN 'prazo_encerrado'
 ELSE p_status END
$$;
REVOKE ALL ON FUNCTION public.pix_direto_status_exibicao(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- A única alteração permitida no registro original é a primeira confirmação.
CREATE FUNCTION public.pix_direto_proteger_registro() RETURNS trigger
LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
 IF (to_jsonb(NEW)-ARRAY['status','confirmado_em','confirmado_por','referencia_bancaria'])
    IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','confirmado_em','confirmado_por','referencia_bancaria'])
 OR OLD.status<>'aguardando_pagamento' OR NEW.status<>'recebido_informado' THEN
  RAISE EXCEPTION 'PIX_REGISTRO_IMUTAVEL' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pix_direto_proteger_registro() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER pix_direto_proteger_registro BEFORE UPDATE ON public.contribuicoes_pix_direto
FOR EACH ROW EXECUTE FUNCTION public.pix_direto_proteger_registro();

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
  IF EXISTS (SELECT 1 FROM public.pix_direto_revisoes r WHERE r.contribuicao_id=d.id) THEN
    RAISE EXCEPTION 'PIX_REVISAO_CANCELADA' USING ERRCODE='22023';
  END IF;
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
-- Compatibilidade temporária: o cliente anterior continua protegido pela RPC existente.
CREATE FUNCTION public.confirmar_pix_direto_assistido(p_id uuid,p_declaracao boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_id uuid; d public.contribuicoes_pix_direto%ROWTYPE;
BEGIN
 v_id:=public.pix_direto_meu_formando();
 IF p_declaracao IS DISTINCT FROM true THEN RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023'; END IF;
 SELECT * INTO d FROM public.contribuicoes_pix_direto WHERE id=p_id AND formando_id=v_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'PIX_INDISPONIVEL' USING ERRCODE='22023'; END IF;
 -- O valor e TXID são obtidos exclusivamente do registro imutável. A RPC anterior serializa a confirmação.
 RETURN public.confirmar_recebimento_pix_direto(d.id,d.txid,d.valor_centavos,NULL,true);
END $$;
REVOKE ALL ON FUNCTION public.confirmar_pix_direto_assistido(uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirmar_pix_direto_assistido(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.listar_meus_pix_diretos(p_pagina integer DEFAULT 0)
 RETURNS TABLE(id uuid, presente_titulo text, nome_contribuinte text, valor_centavos bigint, ambiente text, txid text, titular text, chave_mascarada text, status text, criado_em timestamp with time zone, confirmado_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid;
BEGIN
  v_id:=public.pix_direto_meu_formando();
  IF p_pagina IS NULL OR p_pagina NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT d.id,d.presente_titulo,d.nome_contribuinte,d.valor_centavos,d.ambiente,d.txid,
    d.titular_snapshot,CASE WHEN char_length(d.chave_snapshot)>4 THEN '•••• '||right(d.chave_snapshot,4) ELSE '••••' END,
    public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),d.criado_em,d.confirmado_em
  FROM public.contribuicoes_pix_direto d WHERE d.formando_id=v_id
  ORDER BY d.criado_em DESC,d.id DESC LIMIT 30 OFFSET (p_pagina*30);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_consultar_interno(p_id uuid, p_token_hash text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object(
    'contribuicao_id',d.id,'ambiente',d.ambiente,'status',public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),
    'pix_expira_em',d.criado_em+interval '48 hours','valor_centavos',d.valor_centavos,
    'txid',d.txid,'formando_nome',d.formando_nome,'presente_titulo',d.presente_titulo,
    'titular',d.titular_snapshot,'cidade',d.cidade_snapshot,
    'chave',CASE WHEN public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento' AND cfg.modo=d.ambiente
      AND f.publicado AND p.ativo AND a.ativo AND a.chave_id=d.chave_id
      AND a.chave_atualizada_em=d.chave_atualizada_em
      AND public.pix_direto_chave_autorizada(d.formando_id)=d.chave_id
      THEN d.chave_snapshot ELSE NULL END)
  FROM public.contribuicoes_pix_direto d
  JOIN public.formandos f ON f.id=d.formando_id
  JOIN public.presentes p ON p.id=d.presente_id
  CROSS JOIN public.config_pix_direto cfg
  LEFT JOIN public.adesoes_pix_direto a ON a.formando_id=d.formando_id
  WHERE cfg.id AND d.id=p_id AND d.recuperacao_hash=p_token_hash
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
       OR v_config.documentos_aprovados_em IS NULL OR p_termos IS DISTINCT FROM '1.3'
       OR p_privacidade IS DISTINCT FROM '1.3' OR p_valor_centavos IS NULL OR p_valor_centavos NOT BETWEEN 500 AND 500000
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
END $function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_total(p_presente uuid, p_ambiente text)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT coalesce((SELECT sum(d.valor_centavos)::numeric/100
    FROM public.contribuicoes_pix_direto d WHERE d.presente_id=p_presente
    AND d.ambiente=p_ambiente AND d.status='recebido_informado' AND NOT EXISTS (SELECT 1 FROM public.pix_direto_revisoes r WHERE r.contribuicao_id=d.id)),0)
  + CASE WHEN p_ambiente='producao' THEN coalesce((SELECT sum(c.valor) FROM public.contribuicoes c
    WHERE c.presente_id=p_presente AND c.ambiente_pagamento='producao' AND c.status='pago'),0)
    ELSE 0 END
$function$
;
CREATE OR REPLACE FUNCTION public.resumo_pix_direto_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR public.is_admin() IS DISTINCT FROM true THEN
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
CREATE OR REPLACE FUNCTION public.resumo_pix_direto_formando()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid;
BEGIN
 v_id:=public.pix_direto_meu_formando();
 RETURN (SELECT jsonb_build_object(
 'recebido_centavos',coalesce(sum(valor_centavos) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='recebido_informado'),0)::text,
 'pendente_centavos',coalesce(sum(valor_centavos) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento'),0)::text,
 'recebidos',count(*) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='recebido_informado'),
 'pendentes',count(*) FILTER (WHERE public.pix_direto_status_exibicao(d.id,d.status,d.criado_em)='aguardando_pagamento'), 'habilitados',0)
 FROM public.contribuicoes_pix_direto d WHERE ambiente='producao' AND formando_id=v_id);
END; $function$
;

-- Revisão administrativa não apaga o registro de confirmação e não movimenta dinheiro.
CREATE FUNCTION public.listar_revisoes_pix_direto_admin(p_pagina integer DEFAULT 0)
RETURNS TABLE(id uuid, formando_nome text,presente_titulo text,valor_centavos bigint,ambiente text,txid text,status text,criado_em timestamptz,confirmado_em timestamptz,cancelado_em timestamptz,motivo text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2' OR public.is_admin() IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
 END IF;
 IF p_pagina IS NULL OR p_pagina NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'PIX_DADOS_INVALIDOS' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT d.id,d.formando_nome,d.presente_titulo,d.valor_centavos,d.ambiente,d.txid,
 public.pix_direto_status_exibicao(d.id,d.status,d.criado_em),d.criado_em,d.confirmado_em,r.cancelado_em,r.motivo
 FROM public.contribuicoes_pix_direto d LEFT JOIN public.pix_direto_revisoes r ON r.contribuicao_id=d.id
 ORDER BY d.criado_em DESC,d.id DESC LIMIT 30 OFFSET p_pagina*30;
END $$;
REVOKE ALL ON FUNCTION public.listar_revisoes_pix_direto_admin(integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.listar_revisoes_pix_direto_admin(integer) TO authenticated;

CREATE FUNCTION public.cancelar_registro_pix_direto_admin(p_id uuid,p_motivo text,p_declaracao boolean,p_status_esperado text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_id uuid; v_status text;
BEGIN
 IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2' OR public.is_admin() IS DISTINCT FROM true THEN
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
END $$;
REVOKE ALL ON FUNCTION public.cancelar_registro_pix_direto_admin(uuid,text,boolean,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cancelar_registro_pix_direto_admin(uuid,text,boolean,text) TO authenticated;
