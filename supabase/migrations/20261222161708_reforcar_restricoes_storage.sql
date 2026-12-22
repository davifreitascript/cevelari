update storage.buckets set file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp'] where id in ('formandos','presentes');
alter policy album_admin on storage.objects using (bucket_id='album-turma' and (select public.is_admin_mfa())) with check (bucket_id='album-turma' and (select public.is_admin_mfa()));
alter policy presentes_consultar_imagem_propria on storage.objects using (bucket_id='presentes' and (storage.foldername(name))[1]=(select public.meu_formando_id())::text);
alter policy presentes_enviar_imagem_propria on storage.objects with check (bucket_id='presentes' and (storage.foldername(name))[1]=(select public.meu_formando_id())::text and (select public.is_formando_mfa()));
alter policy presentes_excluir_imagem_propria on storage.objects using (bucket_id='presentes' and (storage.foldername(name))[1]=(select public.meu_formando_id())::text and (select public.is_formando_mfa()));
