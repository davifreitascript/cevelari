-- Executar exclusivamente em transação isolada após instalar a migration.
do $$
begin
 if current_setting('celevari.qa_avatar',true) is distinct from 'isolado' then raise exception 'QA exige ambiente isolado'; end if;
end $$;
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values
 ('99000000-0000-4000-8000-000000000001','avatar-qa-a@example.invalid','{"provider":"google"}','{"avatar_url":"https://lh3.googleusercontent.com/a/qa"}'),
 ('99000000-0000-4000-8000-000000000002','avatar-qa-b@example.invalid','{"provider":"email"}','{"avatar_url":"https://lh3.googleusercontent.com/a/qa"}'),
 ('99000000-0000-4000-8000-000000000003','avatar-qa-c@example.invalid','{"provider":"google"}','{"avatar_url":"https://lh3.googleusercontent.com/a/qa"}'),
 ('99000000-0000-4000-8000-000000000004','avatar-qa-d@example.invalid','{"provider":"google"}','{"avatar_url":"https://evil.example/a"}'),
 ('99000000-0000-4000-8000-000000000005','avatar-qa-e@example.invalid','{"provider":"google"}','{"picture":"https://lh3.googleusercontent.com/a/qa"}'),
 ('99000000-0000-4000-8000-000000000006','avatar-qa-f@example.invalid','{"provider":"google"}','{"picture":"https://lh3.googleusercontent.com/a/qa"}');
insert into public.formandos(id,nome,curso,auth_user_id,foto_url) values
 ('99100000-0000-4000-8000-000000000001','Teste avatar A','QA','99000000-0000-4000-8000-000000000001',null),
 ('99100000-0000-4000-8000-000000000003','Teste avatar C','QA','99000000-0000-4000-8000-000000000003','https://project.supabase.co/storage/v1/object/public/formandos/legado.jpg'),
 ('99100000-0000-4000-8000-000000000005','Teste avatar E','QA','99000000-0000-4000-8000-000000000005',null),
 ('99100000-0000-4000-8000-000000000006','Teste avatar F','QA','99000000-0000-4000-8000-000000000006',null);
update auth.users set raw_user_meta_data='{"picture":"https://lh3.googleusercontent.com/a/alterada"}' where id='99000000-0000-4000-8000-000000000001';
do $$
begin
 assert not exists(select 1 from celevari_access_private.avatar_google_inicial where usuario_id in ('99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000004'));
 assert not has_function_privilege('authenticated','public.avatar_google_reservar(uuid,uuid,text)','execute');
 assert not has_function_privilege('anon','public.avatar_google_registrar(uuid,uuid,text,text)','execute');
 assert not has_table_privilege('authenticated','celevari_access_private.avatar_google_inicial','select');
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000001','99100000-0000-4000-8000-000000000003','perfis-formandos') is null;
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000001','99100000-0000-4000-8000-000000000001','perfis-formandos')='https://lh3.googleusercontent.com/a/qa';
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000001','99100000-0000-4000-8000-000000000001','perfis-formandos') is null;
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000003','99100000-0000-4000-8000-000000000003','perfis-formandos') is null;
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000005','99100000-0000-4000-8000-000000000005','perfis-formandos') is not null;
 assert public.avatar_google_reservar('99000000-0000-4000-8000-000000000006','99100000-0000-4000-8000-000000000006','perfis-formandos') is not null;
end $$;
-- Metadados sintéticos de objetos, sem transferir qualquer arquivo.
insert into storage.buckets(id,name,public) values ('moderacao-perfis','moderacao-perfis',false),('perfis-formandos','perfis-formandos',false) on conflict do nothing;
insert into storage.objects(bucket_id,name) values
 ('moderacao-perfis','perfis-formandos/99100000-0000-4000-8000-000000000001/99200000-0000-4000-8000-000000000001.jpg'),
 ('moderacao-perfis','perfis-formandos/99100000-0000-4000-8000-000000000005/99200000-0000-4000-8000-000000000005.jpg'),
 ('moderacao-perfis','perfis-formandos/99100000-0000-4000-8000-000000000006/99200000-0000-4000-8000-000000000006.jpg');
do $$
declare a uuid;b uuid;c uuid;
begin
 a:=public.avatar_google_registrar('99000000-0000-4000-8000-000000000001','99100000-0000-4000-8000-000000000001','perfis-formandos','99100000-0000-4000-8000-000000000001/99200000-0000-4000-8000-000000000001.jpg');
 b:=public.avatar_google_registrar('99000000-0000-4000-8000-000000000005','99100000-0000-4000-8000-000000000005','perfis-formandos','99100000-0000-4000-8000-000000000005/99200000-0000-4000-8000-000000000005.jpg');
 c:=public.avatar_google_registrar('99000000-0000-4000-8000-000000000006','99100000-0000-4000-8000-000000000006','perfis-formandos','99100000-0000-4000-8000-000000000006/99200000-0000-4000-8000-000000000006.jpg');
 assert not exists(select 1 from public.perfis_formandos where formando_id='99100000-0000-4000-8000-000000000001');
 -- Revisor aprova A, rejeita E; F enviou outra foto manualmente antes da aprovação.
 insert into celevari_access_private.moderacao_midias(usuario_id,perfil_id,bucket,caminho,destino) values
 ('99000000-0000-4000-8000-000000000006','99100000-0000-4000-8000-000000000006','perfis-formandos','99100000-0000-4000-8000-000000000006/99200000-0000-4000-8000-000000000099.jpg','avatar');
 update celevari_access_private.moderacao_midias set estado='aprovada' where id in (a,c);
 update celevari_access_private.moderacao_midias set estado='rejeitada' where id=b;
 assert (select avatar_path='99100000-0000-4000-8000-000000000001/99200000-0000-4000-8000-000000000001.jpg' from public.perfis_formandos where formando_id='99100000-0000-4000-8000-000000000001');
 assert not exists(select 1 from public.perfis_formandos where formando_id in ('99100000-0000-4000-8000-000000000005','99100000-0000-4000-8000-000000000006'));
end $$;
