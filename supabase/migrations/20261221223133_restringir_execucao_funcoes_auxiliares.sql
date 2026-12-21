-- Restrict helpers that do not need to be directly callable by visitors.
REVOKE EXECUTE ON FUNCTION public.meu_formando_id() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.atualizar_atendimento() FROM PUBLIC, anon, authenticated;
-- The internal trigger remains installed; authenticated own-profile lookups continue.
DO $$
BEGIN
  IF has_function_privilege('anon','public.meu_formando_id()','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.meu_formando_id()','EXECUTE')
     OR has_function_privilege('anon','public.atualizar_atendimento()','EXECUTE')
     OR has_function_privilege('authenticated','public.atualizar_atendimento()','EXECUTE')
     OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgfoid='public.atualizar_atendimento()'::regprocedure AND NOT tgisinternal AND tgenabled <> 'D')
  THEN RAISE EXCEPTION 'Unexpected helper grants or trigger configuration';
  END IF;
END $$;
