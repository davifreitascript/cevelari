-- Global sliding-window budget for CAPTCHA-verified public signup requests.
-- No email, IP, token, or other personal information is stored.
CREATE TABLE celevari_private.cadastro_publico_tentativas (
  criado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE celevari_private.cadastro_publico_tentativas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE celevari_private.cadastro_publico_tentativas FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA celevari_private TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE celevari_private.cadastro_publico_tentativas TO service_role;

CREATE FUNCTION public.reservar_limite_cadastro_publico()
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  agora timestamptz;
  total_hora bigint;
  total_dia bigint;
  primeiro_hora timestamptz;
  primeiro_dia timestamptz;
  espera integer := 0;
BEGIN
  -- A single transaction lock prevents concurrent invocations exceeding the quota.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('celevari:cadastro:limite_global',0));
  agora := clock_timestamp();
  DELETE FROM celevari_private.cadastro_publico_tentativas WHERE criado_em <= agora - interval '24 hours';
  SELECT count(*) FILTER (WHERE criado_em > agora - interval '1 hour'), count(*),
         min(criado_em) FILTER (WHERE criado_em > agora - interval '1 hour'), min(criado_em)
    INTO total_hora,total_dia,primeiro_hora,primeiro_dia
    FROM celevari_private.cadastro_publico_tentativas;
  IF total_hora >= 30 THEN
    espera := greatest(espera,ceil(extract(epoch FROM (primeiro_hora + interval '1 hour' - agora)))::integer);
  END IF;
  IF total_dia >= 100 THEN
    espera := greatest(espera,ceil(extract(epoch FROM (primeiro_dia + interval '24 hours' - agora)))::integer);
  END IF;
  IF espera > 0 THEN RETURN espera; END IF;
  INSERT INTO celevari_private.cadastro_publico_tentativas(criado_em) VALUES (agora);
  RETURN 0;
END;
$$;
REVOKE ALL ON FUNCTION public.reservar_limite_cadastro_publico() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_limite_cadastro_publico() TO service_role;
