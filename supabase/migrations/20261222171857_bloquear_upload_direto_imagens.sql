-- O navegador mantém as permissões existentes de consulta e exclusão.
-- Alterações de objetos dos três buckets exigem uma Edge Function com service role.
CREATE POLICY celevari_bloquear_upload_direto
  ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id NOT IN ('formandos', 'presentes', 'album-turma'));

CREATE POLICY celevari_bloquear_atualizacao_direta
  ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
  USING (bucket_id NOT IN ('formandos', 'presentes', 'album-turma'))
  WITH CHECK (bucket_id NOT IN ('formandos', 'presentes', 'album-turma'));

-- Rollback, apenas em caso de falha confirmada:
-- DROP POLICY celevari_bloquear_upload_direto ON storage.objects;
-- DROP POLICY celevari_bloquear_atualizacao_direta ON storage.objects;
