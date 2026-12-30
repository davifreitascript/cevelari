-- Additive prerequisite. Preserves existing roles, records and access until final cutover.
CREATE SCHEMA IF NOT EXISTS celevari_access_private;
REVOKE ALL ON SCHEMA celevari_access_private FROM PUBLIC;
GRANT USAGE ON SCHEMA celevari_access_private TO authenticated, anon, service_role;
CREATE OR REPLACE FUNCTION celevari_access_private.conta_verificada()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    JOIN auth.sessions s ON s.user_id = u.id
    WHERE u.id = (SELECT auth.uid())
      AND s.id::text = (SELECT auth.jwt()->>'session_id')
      AND (s.not_after IS NULL OR s.not_after > now())
      AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL
      AND NOT COALESCE(u.is_anonymous, false)
  );
$$;
REVOKE ALL ON FUNCTION celevari_access_private.conta_verificada() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION celevari_access_private.conta_verificada() TO authenticated, anon, service_role;

-- Preserve the existing legal version; records are immutable and separate
-- from formative applications and payment acceptances. No email is duplicated.
CREATE TABLE public.aceites_legais_visitantes (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  termos_versao text NOT NULL DEFAULT '1.5',
  privacidade_versao text NOT NULL DEFAULT '1.5',
  aceite_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, termos_versao, privacidade_versao)
);
ALTER TABLE public.aceites_legais_visitantes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.aceites_legais_visitantes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.aceites_legais_visitantes TO authenticated;
GRANT INSERT (user_id) ON public.aceites_legais_visitantes TO authenticated;
CREATE POLICY aceite_visitante_leitura_propria ON public.aceites_legais_visitantes
 FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) AND (SELECT celevari_access_private.conta_verificada()));
CREATE POLICY aceite_visitante_insercao_propria ON public.aceites_legais_visitantes
 FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid()) AND (SELECT celevari_access_private.conta_verificada())
  AND termos_versao = '1.5' AND privacidade_versao = '1.5'
 );
CREATE OR REPLACE FUNCTION celevari_access_private.acesso_site()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT celevari_access_private.conta_verificada() AND (
   public.is_admin() OR public.meu_formando_id() IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.aceites_legais_visitantes a
      WHERE a.user_id = (SELECT auth.uid())
        AND a.termos_versao = '1.5' AND a.privacidade_versao = '1.5'
   )
 );
$$;
REVOKE ALL ON FUNCTION celevari_access_private.acesso_site() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION celevari_access_private.acesso_site() TO authenticated, anon, service_role;
CREATE OR REPLACE FUNCTION public.acesso_site_verificado()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT celevari_access_private.acesso_site();
$$;
REVOKE ALL ON FUNCTION public.acesso_site_verificado() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acesso_site_verificado() TO authenticated;
