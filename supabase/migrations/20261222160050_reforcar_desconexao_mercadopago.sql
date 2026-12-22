CREATE OR REPLACE FUNCTION public.desconectar_mercadopago()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_formando_id uuid;
  v_recuperado_oauth boolean;
  v_recuperado_renovacao boolean;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND s.aal::text = 'aal2' AND (s.not_after IS NULL OR s.not_after > now())) THEN
    RETURN false;
  END IF;
  SELECT id
  INTO v_formando_id
  FROM public.formandos
  WHERE auth_user_id = auth.uid() AND arquivado_em IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  v_recuperado_oauth :=
    public.recuperar_bloqueio_oauth_mercadopago(
      v_formando_id
    );

  v_recuperado_renovacao :=
    public.recuperar_renovacao_mercadopago(
      v_formando_id
    );

  IF EXISTS (
    SELECT 1
    FROM public.mercadopago_oauth_bloqueios
    WHERE formando_id = v_formando_id
  ) THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.mercadopago_conexoes
    WHERE formando_id = v_formando_id
      AND renovacao_id IS NOT NULL
  ) THEN
    RETURN false;
  END IF;

  UPDATE public.mercadopago_oauth_tentativas
  SET usado_em = now()
  WHERE formando_id = v_formando_id
    AND usado_em IS NULL;

  UPDATE public.mercadopago_conexoes
  SET
    ativo = false,
    atualizado_em = now()
  WHERE formando_id = v_formando_id
    AND ativo = true;

  RETURN FOUND
    OR v_recuperado_oauth
    OR v_recuperado_renovacao;
END;
$function$;
