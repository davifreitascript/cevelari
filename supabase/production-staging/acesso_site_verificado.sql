-- Staged only. Apply in coordinated release, not to production ahead of the new frontend.
BEGIN;

-- The schema is not exposed through PostgREST. Only the boolean for the
-- calling identity is returned, never auth.users data.
CREATE SCHEMA IF NOT EXISTS celevari_access_private;
REVOKE ALL ON SCHEMA celevari_access_private FROM PUBLIC;
GRANT USAGE ON SCHEMA celevari_access_private TO authenticated, anon, service_role;
CREATE OR REPLACE FUNCTION celevari_access_private.conta_verificada()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = (SELECT auth.uid())
      AND u.email_confirmed_at IS NOT NULL
      AND u.email IS NOT NULL
      AND NOT COALESCE(u.is_anonymous, false)
  );
$$;
REVOKE ALL ON FUNCTION celevari_access_private.conta_verificada() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION celevari_access_private.conta_verificada() TO authenticated, anon, service_role;

-- Remove unauthenticated site reads while preserving current row predicates.
ALTER POLICY "leitura" ON public.album_site TO authenticated;
ALTER POLICY "leitura" ON public.turma_site TO authenticated;
ALTER POLICY "Publico pode visualizar presentes ativos" ON public.presentes TO authenticated;
REVOKE SELECT ON public.album_site, public.turma_site, public.presentes FROM anon;

CREATE POLICY celevari_conta_verificada_leitura ON public.album_site
 AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT celevari_access_private.conta_verificada()));
CREATE POLICY celevari_conta_verificada_leitura ON public.turma_site
 AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT celevari_access_private.conta_verificada()));
CREATE POLICY celevari_conta_verificada_leitura ON public.presentes
 AS RESTRICTIVE FOR SELECT TO authenticated USING ((SELECT celevari_access_private.conta_verificada()));

-- Existing URLs remain database identifiers. The UI resolves these with
-- signed URLs, so no data or object paths need rewriting.
ALTER POLICY "Fotos dos formandos podem ser visualizadas" ON storage.objects TO authenticated
 USING (
   bucket_id = 'formandos'
   AND (
     (SELECT public.is_admin_mfa())
     OR EXISTS (SELECT 1 FROM public.listar_formandos_publicos() f
       WHERE split_part(f.foto_url,'/storage/v1/object/public/formandos/',2) = storage.objects.name)
     OR EXISTS (SELECT 1 FROM public.formandos f
       WHERE f.id = (SELECT public.meu_formando_id())
         AND split_part(f.foto_url,'/storage/v1/object/public/formandos/',2) = storage.objects.name)
   )
 );
ALTER POLICY "album_publicado" ON storage.objects TO authenticated;
CREATE POLICY celevari_presentes_imagens_autenticadas ON storage.objects
 FOR SELECT TO authenticated USING (
   bucket_id = 'presentes' AND (
     (SELECT public.is_admin_mfa())
     OR EXISTS (SELECT 1 FROM public.presentes p
       WHERE p.ativo IS TRUE AND public.formando_publicado(p.formando_id)
         AND split_part(p.imagem_url,'/storage/v1/object/public/presentes/',2) = storage.objects.name)
   )
 );
CREATE POLICY celevari_conteudo_storage_verificado ON storage.objects
 AS RESTRICTIVE FOR SELECT TO anon, authenticated
 USING (bucket_id NOT IN ('formandos','presentes','album-turma') OR (SELECT celevari_access_private.conta_verificada()));

-- Retain server access and existing authenticated permission; no new payment logic.
REVOKE EXECUTE ON FUNCTION public.listar_formandos_publicos(), public.obter_indicadores_publicos(),
 public.consultar_arrecadacao_publica(uuid), public.consultar_arrecadacao_pix_direto(uuid),
 public.formando_publicado(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_formandos_publicos(), public.obter_indicadores_publicos(),
 public.consultar_arrecadacao_publica(uuid), public.consultar_arrecadacao_pix_direto(uuid),
 public.formando_publicado(uuid) TO authenticated, service_role;

-- Existing maintenance, invitations, webhooks, products, user records,
-- and Pix transactions are left untouched.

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
  WHERE p.id=p_presente_id AND p.ativo AND f.publicado AND c.id AND p.valor_meta>0 AND (celevari_access_private.conta_verificada() OR (auth.jwt()->>'role') = 'service_role')
$function$;

CREATE OR REPLACE FUNCTION public.consultar_arrecadacao_publica(p_presente_id uuid)
 RETURNS TABLE(valor_meta numeric, valor_arrecadado numeric, valor_disponivel numeric, percentual_arrecadado numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        a.valor_meta,
        a.valor_arrecadado,
        a.valor_disponivel,
        a.percentual_arrecadado
    FROM public.presentes AS p

    JOIN public.formandos AS f
        ON f.id = p.formando_id

    CROSS JOIN LATERAL
        public.calcular_arrecadacao_presente(
            p.id,
            'producao'
        ) AS a

    WHERE p.id = p_presente_id
      AND p.ativo = true
      AND f.publicado = true AND (celevari_access_private.conta_verificada() OR (auth.jwt()->>'role') = 'service_role');
$function$;

CREATE OR REPLACE FUNCTION public.listar_formandos_publicos()
 RETURNS TABLE(id uuid, nome text, curso text, mensagem text, foto_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT
        f.id,
        f.nome::text,
        f.curso::text,
        f.mensagem::text,
        f.foto_url::text
    FROM public.formandos AS f
    WHERE f.publicado IS TRUE AND (celevari_access_private.conta_verificada() OR (auth.jwt()->>'role') = 'service_role');
$function$;

CREATE OR REPLACE FUNCTION public.obter_indicadores_publicos()
 RETURNS TABLE(total_formandos bigint, total_presentes bigint, total_contribuicoes bigint, total_metas_alcancadas bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    WITH presentes_publicos AS (
        SELECT
            p.id,
            p.valor_meta
        FROM public.presentes p
        INNER JOIN public.formandos f
            ON f.id = p.formando_id
        WHERE p.ativo IS TRUE
          AND f.publicado IS TRUE
    ),
    contribuicoes_confirmadas AS (
        SELECT
            c.presente_id,
            COUNT(*) AS quantidade,
            SUM(c.valor) AS arrecadado
        FROM public.contribuicoes c
        INNER JOIN presentes_publicos p
            ON p.id = c.presente_id
        WHERE c.status = 'pago'
          AND c.ambiente_pagamento = 'producao'
        GROUP BY c.presente_id
    )
    SELECT
        (
            SELECT COUNT(*)
            FROM public.formandos
            WHERE publicado IS TRUE
        ),
        (
            SELECT COUNT(*)
            FROM presentes_publicos
        ),
        (
            SELECT COALESCE(SUM(quantidade), 0)::bigint
            FROM contribuicoes_confirmadas
        ),
        (
            SELECT COUNT(*)
            FROM presentes_publicos p
            INNER JOIN contribuicoes_confirmadas c
                ON c.presente_id = p.id
            WHERE p.valor_meta IS NOT NULL
              AND p.valor_meta > 0
              AND c.arrecadado >= p.valor_meta
        )
    WHERE (celevari_access_private.conta_verificada() OR (auth.jwt()->>'role') = 'service_role');
$function$;

COMMIT;
