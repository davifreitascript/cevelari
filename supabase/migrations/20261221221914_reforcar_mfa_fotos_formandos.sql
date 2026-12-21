-- Maintain public read access; require verified MFA for administrative writes.
ALTER POLICY "Administrador pode enviar fotos" ON storage.objects
  WITH CHECK (bucket_id = 'formandos' AND (SELECT public.is_admin_mfa()));
ALTER POLICY "Administrador pode atualizar fotos" ON storage.objects
  USING (bucket_id = 'formandos' AND (SELECT public.is_admin_mfa()))
  WITH CHECK (bucket_id = 'formandos' AND (SELECT public.is_admin_mfa()));
ALTER POLICY "Administrador pode excluir fotos" ON storage.objects
  USING (bucket_id = 'formandos' AND (SELECT public.is_admin_mfa()));
