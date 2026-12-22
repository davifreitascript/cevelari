CREATE OR REPLACE FUNCTION public.meu_formando_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT f.id
    FROM public.formandos AS f
    WHERE f.auth_user_id = (SELECT auth.uid()) AND f.arquivado_em IS NULL AND EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND (s.not_after IS NULL OR s.not_after > now()))
    LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION public.pix_direto_meu_formando()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2' OR NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id::text = auth.jwt()->>'session_id' AND s.user_id = auth.uid() AND s.aal::text = 'aal2' AND (s.not_after IS NULL OR s.not_after > now())) THEN
    RAISE EXCEPTION 'PIX_MFA_OBRIGATORIO' USING ERRCODE='42501';
  END IF;
  SELECT f.id INTO STRICT v_id FROM public.formandos f WHERE f.auth_user_id=auth.uid() AND f.arquivado_em IS NULL;
  RETURN v_id;
EXCEPTION WHEN no_data_found OR too_many_rows THEN
  RAISE EXCEPTION 'PIX_ACESSO_NEGADO' USING ERRCODE='42501';
END;
$function$
;
